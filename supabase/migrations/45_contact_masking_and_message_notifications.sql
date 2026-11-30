-- ==============================================================================
-- ŞANTİYE GO – 45: İLETİŞİM MASKELEME GÜÇLENDİRME VE MESAJ BİLDİRİM METNİ
-- Tamamı idempotent; Supabase SQL Editor'de tek seferde çalıştırılabilir.
--
-- Sorunlar (canlı denetim, 2026-11-30):
--  1) Telefon gizleme yalnız tek parça 05xx cep numaralarını yakalıyordu:
--     sabit hat (0212…), 0850 ve yabancı numaralar (+49…) açık görünüyordu;
--     numara iki-üç mesaja bölünerek ("0532" / "123 45 67") yazılınca hiç gizlenmiyordu.
--  2) Mesaj bildirimi her zaman "İlanınızla ilgili yeni bir mesaj aldınız." diyordu;
--     alıcının ilanı olmadığı halde alıcıya da bu metin gidiyordu.
-- ==============================================================================

-- 1. Rakam dizisi tam bir Türkiye cep / sabit hat / 0850 numarası mı?
CREATE OR REPLACE FUNCTION public.is_phone_digits(p_digits TEXT)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    d TEXT := regexp_replace(COALESCE(p_digits, ''), '[^0-9]', '', 'g');
BEGIN
    IF d LIKE '0090%' THEN
        d := '0' || substr(d, 5);
    ELSIF d LIKE '90%' AND length(d) = 12 THEN
        d := '0' || substr(d, 3);
    END IF;
    RETURN d ~ '^0?5[0-9]{9}$' OR d ~ '^0([2-4][0-9]{2}|850)[0-9]{7}$';
END;
$$;

-- 2. Maskeleme motoru: sabit hat, 0850 ve yabancı numaralar eklendi
CREATE OR REPLACE FUNCTION public.mask_contact_info(p_text TEXT)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    v_result TEXT;
    v_is_masked BOOLEAN := false;
    v_detected TEXT[] := '{}';
    v_phone_pattern TEXT;
    v_email_pattern TEXT;
    v_iban_pattern TEXT;
    v_keyword_pattern TEXT;
BEGIN
    IF p_text IS NULL OR length(trim(p_text)) = 0 THEN
        RETURN jsonb_build_object('sanitized_text', '', 'is_masked', false, 'detected_types', '[]'::jsonb);
    END IF;

    v_result := p_text;

    -- 1. IBAN Tespiti (TR ile başlayan 2 kontrol hanesi ve en az 16 hane)
    -- (TR tek başına asla maskelenmez; en az 16 karakter rakam/boşluk/harf olmalıdır)
    v_iban_pattern := '(?i)(^|[^a-zA-Z0-9])TR\s*[0-9]{2}[\s0-9A-Z]{14,28}([^a-zA-Z0-9]|$)';
    IF v_result ~ v_iban_pattern THEN
        v_is_masked := true;
        v_detected := array_append(v_detected, 'iban');
        v_result := regexp_replace(v_result, v_iban_pattern, '\1[iletişim bilgisi gizlendi]\2', 'gi');
    END IF;

    -- 2. E-Posta Tespiti
    v_email_pattern := '(?i)[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}';
    IF v_result ~ v_email_pattern THEN
        v_is_masked := true;
        v_detected := array_append(v_detected, 'email');
        v_result := regexp_replace(v_result, v_email_pattern, '[iletişim bilgisi gizlendi]', 'gi');
    END IF;

    -- 3. Türkiye ve Uluslararası Telefon Tespiti (05xx, 5xx, +905xx, boşluklu/noktalı)
    -- Yanlış alarm koruması: Fiyat (15.000 ₺), Tonaj (22 ton), m² (120 m²), Model (CAT 320D) maskelenmez.
    v_phone_pattern := '(?i)(^|[^0-9])(\+?90\s*|\b0\s*)?5[0-9]{2}[\s\.\-_/]*[0-9]{3}[\s\.\-_/]*[0-9]{2}[\s\.\-_/]*[0-9]{2}([^0-9]|$)';
    IF v_result ~ v_phone_pattern THEN
        v_is_masked := true;
        v_detected := array_append(v_detected, 'phone');
        v_result := regexp_replace(v_result, v_phone_pattern, '\1[iletişim bilgisi gizlendi]\3', 'gi');
    END IF;

    -- Bitişik 10 veya 11 haneli 05xx veya 5xx telefonlar
    IF v_result ~ '(?i)(^|[^0-9])(0?5[0-9]{9})([^0-9]|$)' THEN
        v_is_masked := true;
        v_detected := array_append(v_detected, 'phone');
        v_result := regexp_replace(v_result, '(?i)(^|[^0-9])(0?5[0-9]{9})([^0-9]|$)', '\1[iletişim bilgisi gizlendi]\3', 'gi');
    END IF;

    -- Tek tek ayrık yazılmış rakamlar (örn: 0 5 3 2 1 2 3 4 5 6 7)
    IF v_result ~ '(?i)(^|[^0-9])0\s*5\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]([^0-9]|$)' THEN
        v_is_masked := true;
        v_detected := array_append(v_detected, 'phone');
        v_result := regexp_replace(v_result, '(?i)(^|[^0-9])0\s*5\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]\s*[0-9]([^0-9]|$)', '\1[iletişim bilgisi gizlendi]\2', 'gi');
    END IF;

    -- 4. Harici İletişim / Kaçak Yönlendirme Kelimeleri
    v_keyword_pattern := '(?i)(^|[^a-zA-Z0-9çşğüıöÇŞĞÜİÖ])(whatsapp|watsap|watcap|wp|w/p|telegram|t\.me|instagram|insta|özelden\s*yaz|özelden\s*ara|ozelden\s*yaz|ozelden\s*ara|elden\s*anlaşalım|elden\s*anlasalim|elden\s*öde|elden\s*ode|aradan\s*çıkalım|komisyonsuz\s*halledelim)([^a-zA-Z0-9çşğüıöÇŞĞÜİÖ]|$)';
    IF v_result ~ v_keyword_pattern THEN
        v_is_masked := true;
        v_detected := array_append(v_detected, 'keyword');
        v_result := regexp_replace(v_result, v_keyword_pattern, '\1[iletişim bilgisi gizlendi]\3', 'gi');
    END IF;

    -- 3b. Sabit hat ve 0850 (0212 555 44 33, +90 (312) 444 55 66, 0850 222 33 44) – başta 0 / +90 / 0090 şart
    IF v_result ~ '(^|[^0-9])(\+\s*90|0090|0)[\s.-]*\(?\s*([2-4][0-9]{2}|850)\s*\)?[\s.-]*[0-9]{3}[\s.-]*[0-9]{2}[\s.-]*[0-9]{2}([^0-9]|$)' THEN
        v_is_masked := true;
        v_detected := array_append(v_detected, 'phone');
        v_result := regexp_replace(v_result, '(^|[^0-9])(\+\s*90|0090|0)[\s.-]*\(?\s*([2-4][0-9]{2}|850)\s*\)?[\s.-]*[0-9]{3}[\s.-]*[0-9]{2}[\s.-]*[0-9]{2}([^0-9]|$)', '\1[iletişim bilgisi gizlendi]\4', 'g');
    END IF;

    -- 3c. Yabancı numaralar: "+" veya "00" + ülke kodu, toplam en az 9 rakam (+90 numaralar yukarıda zaten gizlendi)
    IF v_result ~ '(^|[^0-9])(\+|00)[1-9]([\s.()-]*[0-9]){8,14}([^0-9]|$)' THEN
        v_is_masked := true;
        v_detected := array_append(v_detected, 'phone');
        v_result := regexp_replace(v_result, '(^|[^0-9])(\+|00)[1-9]([\s.()-]*[0-9]){8,14}([^0-9]|$)', '\1[iletişim bilgisi gizlendi]\4', 'g');
    END IF;

    -- Mükerrer maskeleme temizliği: "[iletişim bilgisi gizlendi] [iletişim bilgisi gizlendi]" -> "[iletişim bilgisi gizlendi]"
    v_result := regexp_replace(v_result, '(\[iletişim bilgisi gizlendi\]\s*)+', '[iletişim bilgisi gizlendi] ', 'gi');
    v_result := trim(v_result);

    RETURN jsonb_build_object(
        'sanitized_text', v_result,
        'is_masked', v_is_masked,
        'detected_types', to_jsonb(v_detected)
    );
END;
$$;

-- 3. Mesaj gönderme: parça parça numara kontrolü + alıcıya göre bildirim metni
CREATE OR REPLACE FUNCTION public.send_message_rpc(
    p_conversation_id UUID,
    p_content TEXT,
    p_attachment_url TEXT DEFAULT NULL,
    p_client_message_id TEXT DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_sender_id UUID;
    v_conv RECORD;
    v_recipient_id UUID;
    v_clean_content TEXT;
    v_mask_res jsonb;
    v_is_masked BOOLEAN := false;
    v_detected_types jsonb := '[]'::jsonb;
    v_msg_count_min INT;
    v_msg_count_day INT;
    v_new_msg RECORD;
    v_existing_msg_id UUID;
    v_now TIMESTAMPTZ := NOW();
    v_throttle_minutes INT := 15;
    v_should_email BOOLEAN := false;
    v_prev RECORD;
    v_lead TEXT;
    v_run TEXT;
    v_combined TEXT;
    v_split BOOLEAN := false;
BEGIN
    v_sender_id := auth.uid();
    IF v_sender_id IS NULL THEN
        RAISE EXCEPTION 'Mesaj göndermek için giriş yapmalısınız.';
    END IF;

    -- 1. Konuşmayı doğrula ve katılımcı kontrolü yap
    SELECT c.*, co.user_id AS company_owner_id
    INTO v_conv
    FROM public.conversations c
    LEFT JOIN public.companies co ON co.id = c.company_id
    WHERE c.id = p_conversation_id;

    IF v_conv.id IS NULL THEN
        RAISE EXCEPTION 'Konuşma bulunamadı.';
    END IF;

    -- Eğer seller_id henüz NULL ise ve şirket sahibi varsa güncelle
    IF v_conv.seller_id IS NULL AND v_conv.company_owner_id IS NOT NULL THEN
        UPDATE public.conversations SET seller_id = v_conv.company_owner_id WHERE id = v_conv.id;
        v_conv.seller_id := v_conv.company_owner_id;
    END IF;

    -- Yetki kontrolü: Sadece alıcı veya satıcı mesaj gönderebilir
    IF v_sender_id IS DISTINCT FROM v_conv.buyer_id AND v_sender_id IS DISTINCT FROM v_conv.seller_id THEN
        RAISE EXCEPTION 'Bu konuşmaya mesaj gönderme yetkiniz bulunmamaktadır.';
    END IF;

    -- Alıcı kimliğini belirle
    IF v_sender_id = v_conv.buyer_id THEN
        v_recipient_id := v_conv.seller_id;
    ELSE
        v_recipient_id := v_conv.buyer_id;
    END IF;

    -- 2. Engelleme kontrolü (v_recipient_id varsa)
    IF v_recipient_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.user_blocks
        WHERE (blocker_id = v_sender_id AND blocked_id = v_recipient_id)
           OR (blocker_id = v_recipient_id AND blocked_id = v_sender_id)
    ) THEN
        RAISE EXCEPTION 'Engelleme nedeniyle bu kullanıcıya mesaj gönderilemez.';
    END IF;

    -- 3. Çift gönderim kontrolü (idempotency)
    IF p_client_message_id IS NOT NULL AND length(trim(p_client_message_id)) > 0 THEN
        SELECT id INTO v_existing_msg_id
        FROM public.messages
        WHERE conversation_id = p_conversation_id AND client_message_id = p_client_message_id;

        IF v_existing_msg_id IS NOT NULL THEN
            SELECT * INTO v_new_msg FROM public.messages WHERE id = v_existing_msg_id;
            RETURN jsonb_build_object(
                'success', true,
                'message', to_jsonb(v_new_msg),
                'is_duplicate', true
            );
        END IF;
    END IF;

    -- 4. İçerik ve Uzunluk Doğrulaması
    v_clean_content := trim(COALESCE(p_content, ''));
    v_clean_content := regexp_replace(v_clean_content, '<[^>]+>', '', 'g');

    IF length(v_clean_content) = 0 AND (p_attachment_url IS NULL OR length(trim(p_attachment_url)) = 0) THEN
        RAISE EXCEPTION 'Mesaj içeriği boş olamaz.';
    END IF;

    IF length(v_clean_content) > 2000 THEN
        RAISE EXCEPTION 'Mesaj uzunluğu 2000 karakter sınırını aşamaz.';
    END IF;

    -- 5. Hız Sınırı Denetimi (Dakikada maks 20, günde maks 500)
    SELECT COUNT(*) INTO v_msg_count_min
    FROM public.messages
    WHERE sender_id = v_sender_id AND created_at > (v_now - INTERVAL '1 minute');

    IF v_msg_count_min >= 20 THEN
        RAISE EXCEPTION 'Çok hızlı mesaj gönderiyorsunuz. Lütfen biraz bekleyiniz.';
    END IF;

    SELECT COUNT(*) INTO v_msg_count_day
    FROM public.messages
    WHERE sender_id = v_sender_id AND created_at > (v_now - INTERVAL '1 day');

    IF v_msg_count_day >= 500 THEN
        RAISE EXCEPTION 'Günlük mesaj gönderme limitinize ulaştınız.';
    END IF;

    -- 6a. Parça parça yazılan numara: gönderenin son 10 dakikadaki mesajlarının SONUNDAKİ rakamlar
    --     + bu mesajın BAŞINDAKİ rakamlar birlikte tam numara oluşturuyorsa bu parça gizlenir.
    v_lead := substring(v_clean_content from '^\s*\+?[0-9](?:[0-9\s._/()-]*[0-9])?');
    IF v_lead IS NOT NULL THEN
        v_combined := regexp_replace(v_lead, '[^0-9]', '', 'g');
        FOR v_prev IN
            SELECT content FROM public.messages
            WHERE conversation_id = p_conversation_id AND sender_id = v_sender_id
              AND created_at > (v_now - INTERVAL '10 minutes')
            ORDER BY created_at DESC LIMIT 3
        LOOP
            v_run := substring(COALESCE(v_prev.content, '') from '\+?[0-9][0-9\s._/()-]*$');
            EXIT WHEN v_run IS NULL;
            v_combined := regexp_replace(v_run, '[^0-9]', '', 'g') || v_combined;
            IF public.is_phone_digits(v_combined) THEN
                v_split := true;
                EXIT;
            END IF;
            -- Önceki mesaj yalnız rakamdan oluşmuyorsa daha geriye gidilmez
            EXIT WHEN regexp_replace(COALESCE(v_prev.content, ''), '[0-9\s._/()+-]', '', 'g') <> '';
        END LOOP;
        IF v_split THEN
            v_clean_content := regexp_replace(v_clean_content, '^\s*\+?[0-9](?:[0-9\s._/()-]*[0-9])?', '[iletişim bilgisi gizlendi]');
        END IF;
    END IF;

    -- 6. Sunucu Tarafı 9A İletişim Maskelemesi
    v_mask_res := public.mask_contact_info(v_clean_content);
    v_clean_content := v_mask_res->>'sanitized_text';
    v_is_masked := (v_mask_res->>'is_masked')::boolean OR v_split;
    v_detected_types := v_mask_res->'detected_types';
    IF v_split AND NOT (v_detected_types ? 'phone') THEN
        v_detected_types := v_detected_types || '["phone"]'::jsonb;
    END IF;

    -- Maskeleme gerçekleştiyse logla ve profilde ihlal sayacını artır
    IF v_is_masked THEN
        INSERT INTO public.compliance_mask_logs (
            user_id,
            entity_type,
            entity_id,
            detected_types,
            created_at
        ) VALUES (
            v_sender_id,
            'message',
            p_conversation_id::text,
            ARRAY(SELECT jsonb_array_elements_text(v_detected_types)),
            v_now
        );

        UPDATE public.profiles
        SET mask_violation_count = COALESCE(mask_violation_count, 0) + 1
        WHERE id = v_sender_id;
    END IF;

    -- 7. Mesajı Veritabanına Ekle
    INSERT INTO public.messages (
        id,
        conversation_id,
        sender_id,
        content,
        attachment_url,
        client_message_id,
        is_read,
        created_at
    ) VALUES (
        gen_random_uuid(),
        p_conversation_id,
        v_sender_id,
        v_clean_content,
        p_attachment_url,
        p_client_message_id,
        false,
        v_now
    )
    RETURNING * INTO v_new_msg;

    -- 8. Konuşmanın son mesaj zamanını güncelle
    UPDATE public.conversations
    SET last_message_at = v_now,
        updated_at = v_now
    WHERE id = p_conversation_id;

    -- 9. Alıcıya Uygulama İçi Bildirim Ekle (v_recipient_id NULL değilse)
    IF v_recipient_id IS NOT NULL THEN
        INSERT INTO public.notifications (
            id,
            user_id,
            type,
            title,
            content,
            link_url,
            is_read,
            created_at
        ) VALUES (
            gen_random_uuid(),
            v_recipient_id,
            'new_message',
            'Yeni Mesaj',
            CASE
                WHEN v_recipient_id = v_conv.buyer_id THEN 'Firmadan yeni bir mesaj aldınız.'
                WHEN v_conv.listing_id IS NOT NULL THEN 'İlanınızla ilgili yeni bir mesaj aldınız.'
                ELSE 'Yeni bir mesaj aldınız.'
            END,
            '/mesajlar?conv=' || p_conversation_id,
            false,
            v_now
        );

        -- 10. E-posta Bildirim Kısıtlaması (Throttling) Hesaplama
        INSERT INTO public.message_email_notifications (
            recipient_id,
            conversation_id,
            last_sent_at,
            pending_count,
            created_at
        ) VALUES (
            v_recipient_id,
            p_conversation_id,
            v_now,
            1,
            v_now
        )
        ON CONFLICT (recipient_id, conversation_id) DO UPDATE SET
            pending_count = CASE 
                WHEN public.message_email_notifications.last_sent_at < (v_now - (v_throttle_minutes || ' minutes')::interval) THEN 1
                ELSE public.message_email_notifications.pending_count + 1
            END,
            last_sent_at = CASE 
                WHEN public.message_email_notifications.last_sent_at < (v_now - (v_throttle_minutes || ' minutes')::interval) THEN v_now
                ELSE public.message_email_notifications.last_sent_at
            END
        RETURNING (last_sent_at = v_now AND pending_count = 1) INTO v_should_email;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'message', to_jsonb(v_new_msg),
        'is_masked', v_is_masked,
        'info_notice', CASE 
            WHEN v_is_masked THEN 'İletişim bilgisi tespit edildi ve maskelendi. Teklif onaylandıktan sonra bilgiler her iki tarafa otomatik paylaşılacaktır.'
            ELSE NULL 
        END,
        'email_notification', jsonb_build_object(
            'should_send', v_should_email,
            'recipient_id', v_recipient_id
        )
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.send_message_rpc(UUID, TEXT, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

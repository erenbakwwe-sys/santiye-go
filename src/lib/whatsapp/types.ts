/**
 * WhatsApp ilan botu – ortak tipler.
 * Bu klasördeki çekirdek modüller (flow, text, fields, parse, signature) saf TypeScript'tir;
 * veritabanı, ağ ve yapay zeka bağımlılıkları arayüzlerle dışarıdan verilir (test edilebilir).
 */

export type SessionState =
  | 'greeting' // karşılama
  | 'info' // "Bilgi almak istiyorum": soru bekleniyor
  | 'category_group' // ana kategori (iş makinesi / malzeme / nakliye)
  | 'category' // alt kategori (liste)
  | 'listing_type' // satılık / kiralık
  | 'details' // ilan alanları
  | 'photos' // fotoğraflar
  | 'company_name' // firma adı
  | 'contact_name' // yetkili adı
  | 'summary' // özet / onay
  | 'edit_select' // "Düzenle": hangi alan
  | 'completed' // ilan gönderildi (veya iptal edildi)
  | 'handed_off' // yetkiliye aktarıldı
  | 'closed'; // ısrarlı alakasız/küfürlü mesaj sonrası sohbet kapatıldı

export type FieldKey =
  | 'title'
  | 'brand_model'
  | 'year'
  | 'condition'
  | 'working_hours'
  | 'unit'
  | 'quantity'
  | 'capacity'
  | 'location'
  | 'price'
  | 'price_period'
  | 'description';

/** Botun düzenleyebildiği alanlar (alan anahtarları + adım grupları). */
export type EditTarget = FieldKey | 'category' | 'listing_type' | 'photos' | 'seller';

export type CategoryGroup = string; // ana kategori slug'ı (ör. is-makineleri)

export type ListingKind = 'sale' | 'rental';
export type PricePeriod = 'daily' | 'weekly' | 'monthly';

export interface DraftData {
  group?: CategoryGroup;
  category_slug?: string;
  listing_type?: ListingKind;
  title?: string;
  brand_model?: string;
  year?: number;
  condition?: 'new' | 'used';
  working_hours?: number;
  unit?: string; // malzeme birimi anahtarı (ton, torba, m3 ...)
  quantity?: number;
  capacity?: string;
  city_id?: number;
  city_name?: string;
  district_id?: number;
  district_name?: string;
  lat?: number;
  lng?: number;
  price?: number;
  price_on_request?: boolean;
  price_period?: PricePeriod;
  description?: string;
  photos?: string[];
  company_name?: string | null;
  contact_name?: string;
  /** Kullanıcının "geç" dediği isteğe bağlı alanlar. */
  skipped?: FieldKey[];
  /** Botun son sorduğu alan (kısa cevaplar bu alana yazılır). */
  awaiting?: FieldKey | null;
  /** Düzenleme modunda: alan cevaplanınca özete dönülür. */
  editing?: boolean;
  /** Alt kategori listesinde sayfa (10 satır sınırı). */
  category_page?: number;
  /** İlçe bulunamadı denemeleri. */
  district_misses?: number;
  /** Yönetici onayında gösterilecek uyarılar. */
  flags?: { contact_removed?: boolean; district_guessed?: boolean };
  /** Yetkiliye aktarılınca not (kullanıcının sorusu vb.). */
  handoff_note?: string;
  handoff_ack_at?: string;
  closed_at?: string;
  /** Kullanıcı fotoğrafları bitirdi mi ("Tamam"). */
  photos_done?: boolean;
  /** Yetkili adı profil adından farklı yazılacak. */
  name_custom?: boolean;
  /** Kayıtlı ilan kimliği (tamamlandıktan sonra). */
  listing_id?: string;
}

export interface SessionSnapshot {
  waId: string;
  state: SessionState;
  data: DraftData;
  handedOff: boolean;
  handoffReason?: string | null;
  strikes: number;
  profileName?: string | null;
  lastInboundAt?: string | null; // bu mesajdan ÖNCEKİ son gelen mesaj zamanı
  /** Daha önce ilan vermiş satıcının kayıtlı adları. */
  seller?: { contactName?: string | null; companyName?: string | null } | null;
}

export type InboundEvent =
  | { kind: 'text'; text: string }
  | { kind: 'interactive'; id: string; title: string }
  | { kind: 'image'; url: string | null; caption?: string }
  | { kind: 'audio'; transcript: string | null }
  | { kind: 'location'; lat: number; lng: number; name?: string; address?: string }
  | { kind: 'unsupported'; type: string };

export interface ButtonOption {
  id: string;
  title: string;
}

export interface ListRow {
  id: string;
  title: string;
  description?: string;
}

export type OutboundMessage =
  | { type: 'text'; body: string }
  | { type: 'buttons'; body: string; buttons: ButtonOption[] }
  | { type: 'list'; body: string; button: string; rows: ListRow[] };

export type FlowAction =
  | { type: 'submit_listing' }
  | { type: 'handoff'; reason: string; note?: string }
  | { type: 'close' };

export interface FlowResult {
  session: SessionSnapshot;
  messages: OutboundMessage[];
  actions: FlowAction[];
}

export interface CategoryInfo {
  id: string;
  slug: string;
  name: string;
  parentSlug: string | null;
}

export type Intent =
  | 'provide_info'
  | 'confirm'
  | 'deny'
  | 'skip'
  | 'done'
  | 'cancel'
  | 'wants_human'
  | 'question'
  | 'off_topic'
  | 'abusive'
  | 'greeting';

export interface ExtractedFields {
  category_slug?: string | null;
  listing_type?: ListingKind | null;
  title?: string | null;
  brand_model?: string | null;
  year?: number | null;
  condition?: 'new' | 'used' | null;
  working_hours?: number | null;
  unit?: string | null;
  quantity?: number | null;
  capacity?: string | null;
  city?: string | null;
  district?: string | null;
  price?: number | null;
  price_on_request?: boolean | null;
  price_period?: PricePeriod | null;
  description?: string | null;
  company_name?: string | null;
  contact_name?: string | null;
}

export interface Extraction {
  intent: Intent;
  fields: ExtractedFields;
}

export interface ExtractInput {
  text: string;
  state: SessionState;
  awaiting: FieldKey | null;
  data: DraftData;
  categories: CategoryInfo[];
}

export interface Extractor {
  extract(input: ExtractInput): Promise<Extraction>;
}

export interface GeoMatch {
  cityId: number;
  cityName: string;
  districtId?: number;
  districtName?: string;
}

export interface GeoResolver {
  /** Serbest metinden il/ilçe bulur (ör. "İstanbul Esenyurt", "Esenyurt"). */
  parse(text: string): Promise<GeoMatch | null>;
  /** İl adı (+ilçe adı) eşleştirme; LLM ayrı alanlar döndürdüğünde. */
  resolve(city: string | null | undefined, district: string | null | undefined): Promise<GeoMatch | null>;
  /** Bir ilde ilçe adını bulur. */
  findDistrict(cityId: number, text: string): Promise<{ id: number; name: string } | null>;
  /** WhatsApp konum mesajından en yakın ilçe. */
  nearest(lat: number, lng: number): Promise<GeoMatch | null>;
  /** İlçe bulunamazsa ilin merkez ilçesi. */
  defaultDistrict(cityId: number): Promise<{ id: number; name: string } | null>;
}

export interface FlowDeps {
  categories: CategoryInfo[];
  extractor: Extractor;
  geo: GeoResolver;
  now: Date;
}

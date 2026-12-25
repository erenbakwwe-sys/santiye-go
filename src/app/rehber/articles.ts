import type { ReactNode } from 'react';
import { renderBlocks, type Block } from './blocks';
import { MACHINE_GUIDES } from './guides-machines';
import { SITE_GUIDES } from './guides-site';

export interface GuideArticle {
  slug: string;
  title: string;
  summary: string;
  category: string;
  readTimeMin: number;
  date: string; // YYYY-MM-DD
  /** İlgili ilan, hesaplayıcı ve fiyat bağlantılarının alındığı kategori ya da konu */
  topic: string;
  body: ReactNode;
}
export type GuideSource = Omit<GuideArticle, 'body'> & { blocks: Block[] };

const FIRST_GUIDE: GuideSource = {
  slug: 'is-makinesi-kiralarken-dikkat-edilmesi-gerekenler',
  title: 'Şantiye Ekipmanı ve Makine Kiralama Rehberi',
  summary: 'Operatör belgeleri, periyodik muayene raporları, nakliye sorumluluğu ve kira sözleşmesi maddeleri hakkında rehber.',
  category: 'Mevzuat & Standartlar',
  topic: 'is-makineleri',
  readTimeMin: 2,
  date: '2026-10-15',
  blocks: [
    'Doğru makine ve ekipman, şantiyenin bütçesini ve iş programını korur. Operatör belgesi, yakıt ve şantiyeye nakliye kira başlamadan netleştirilmelidir.',
    '## Operatör belgeleri',
    'Operatörlü kiralamada operatörün kullandığı makineye uygun operatörlük belgesini ve G sınıfı sürücü belgesini isteyin. Belgenin makine türünü kapsadığını kontrol edin.',
    '## Periyodik kontrol raporu',
    'İş Ekipmanlarının Kullanımında Sağlık ve Güvenlik Şartları Yönetmeliği, kaldırma araçları ve iş makineleri için yetkili kişilerce yapılan periyodik kontrol ister. Raporun tarihini ve makinenin seri numarasıyla eşleştiğini kontrol edin.',
    '## Nakliye ve teslim',
    ['Getirme ve götürme ücretini kimin ödeyeceğini yazın.', 'Teslimde makinenin fotoğrafını çekin, çalışma saatini ve yakıt seviyesini not edin.', 'İade günü aynı kontrolü iki taraf birlikte yapsın.'],
    '## Sözleşmede olması gerekenler',
    ['Kira süresi, günlük çalışma saati ve fazla mesai ücreti', 'Yakıt, bakım ve lastik giderleri', 'Arıza ve hava koşulu nedeniyle duran günler', 'Hasar, hırsızlık ve üçüncü kişi sigortası'],
  ],
};

/** Yalnızca gerçekten içeriği olan makaleler. İçeriksiz adres /rehber/[slug] içinde 404 verir. */
export const GUIDES: GuideArticle[] = [FIRST_GUIDE, ...MACHINE_GUIDES, ...SITE_GUIDES].map(({ blocks, ...g }) => ({
  ...g,
  body: renderBlocks(blocks),
}));

export function getGuide(slug: string): GuideArticle | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

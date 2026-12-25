/** Ana sayfadaki marka tanıtımı ve sık sorulanlar; metin görünürdür, arama motoruna gizli kelime verilmez. */
const FAQ: [string, string][] = [
  [
    'ŞantiyeGO nedir?',
    'ŞantiyeGO (Şantiye GO), iş makinesi kiralama, yapı malzemesi, yedek parça ve nakliye için firmalarla şantiyeleri buluşturan pazaryeridir. Resmî adresimiz santiyego.com.',
  ],
  [
    'Neler bulabilirim?',
    'Kepçe, ekskavatör, vinç, forklift ve manlift kiralama; çimento, inşaat demiri ve hazır beton; iskele ve kalıp; hafriyat kamyonu ve lowbed nakliye; iş makinesi yedek parçaları.',
  ],
  [
    'Teklif istemek ücretli mi?',
    'Hayır. İhtiyacınızı bir kez yazarsınız, bölgenizdeki firmalar fiyat verir. Teklif istemek ücretsizdir.',
  ],
  [
    'Makinemi veya ürünümü nasıl ilana koyarım?',
    'Ücretsiz firma hesabı açın, fotoğraf ve bilgileri ekleyip ilanınızı gönderin. İsterseniz fiyat yazmadan "Teklif al" seçeneğini kullanabilirsiniz.',
  ],
];

export default function BrandFaq() {
  return (
    <section aria-labelledby="santiyego-nedir">
      <h2 id="santiyego-nedir" className="section-title">
        ŞantiyeGO hakkında sık sorulanlar
      </h2>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
        {FAQ.map(([q, a]) => (
          <div key={q}>
            <h3 className="font-semibold text-navy-900">{q}</h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

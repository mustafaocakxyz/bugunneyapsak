// Coordinates are the thresholds of the houses, in village units.
export const activities = [
  {
    id: "tarif", name: "Tarif Dene", x: 90, y: 88, tint: "#ffc5bf",
    ideas: [
      { title: "Bebe Bisküvülü Smoothie", image: "smoothie", text: "Sen zaten en iyi şekilde yapmasını biliyorsun, kocan da bayılıyor!" },
      { title: "Çilekli Protein Shake", image: "shake", text: "Çilek yoksa başka aroma da olur ama protein shake her zaman iyidir :)" },
      { title: "Bardakta Tiramisu", image: "tiramisu", text: "Biraz kahve, labne, birkaç kedi dili bisküvi ve bol kakao. İki küçük bardak hazırlasan, birini de bana ayırsan?" },
      { title: "Buzlu Muzlu Latte", image: "latte", text: "Olgun bir muz, soğuk süt, bir fincan espresso ve bol buzla bir Ayş Cafe klasiği yap. İlk müşterin ben olayım!" },
      { title: "Çilekli Yoğurt Kırıkları", image: "yogurt", text: "Ballı yoğurdu yağlı kâğıda yay. Üstüne çilek dilimleri ve bitter çikolata serp. Dondurup kırınca çıtır çıtır!" },
      { title: "Hurma Topları", image: "hurma", text: "Hurma, ceviz ve kakaoyla lokmalık toplar yap. Hindistan cevizine bulayınca minik kartoplarına benziyorlar." },
      { title: "En İyisini Sen Bilirsin", image: "tarif-sec", text: "Eğer buradaki tariflerden hoşlanmadıysan aklına gelen başka bir tarifi yap, kocana da bu tarif listesini zenginleştirmesini söyle!" },
    ],
  },
  {
    id: "kitap", name: "Kitap Oku", x: 39, y: 164, tint: "#ffc98c",
    ideas: [
      { image: "kitap", text: "Çayını demle, rahat köşene yerleş. Çayın bitene kadar şu anda okuduğun kitaptan birkaç sayfa oku." },
      { image: "altini-ciz", text: "Çok sevdiğin bir kitabı raftan indir. Altını çizdiğin bir cümleyi bul ve o sayfayı yeniden oku. Bakalım bugün sana ne söyleyecek?" },
      { image: "kitaplik", text: "Sürekli okumak istediğin ama rafta duran o kitap… Bugün ilk on sayfasına bir şans ver. Belki akşama kadar bitirmiş bile olabilirsin!" },
    ],
  },
  {
    id: "kuran", name: "Kur'an Oku", x: 141, y: 164, tint: "#a6dfc7",
    ideas: [
      { image: "kuran", text: "Kendine 10–20 dakika ayırıp Kur’an’dan 1–5 sayfa oku. Rabbim okuduğun her harfe sevap, kalbine de huzur versin." },
      { image: "tilavet", text: "Bugün sevdiğin bir sureyi seç ve oku, istersen de İslam Subhi’den dinle. Yüreğine dokunan ayetleri kaydet ve akşam benimle paylaş." },
      { image: "dua", text: "Mushafını açıp kaldığın yerden bir sayfa oku. Sonra ellerini açıp içinden geldiği gibi Rabbine dua et." },
    ],
  },
  {
    id: "sure", name: "Sure Ezberle", x: 37, y: 240, tint: "#b6b4ef",
    ideas: [
      { image: "ayet", text: "Kur’an’dan çok sevdiğin bir ayet seç. Önce birkaç kez yüzünden oku, sonra gözlerini kapatıp tekrar et. Hem namazda okuyabilir hem de sohbetlerde aktarabilirsin!" },
      { image: "aksam-ezber", text: "Kısa bir sure seç (Fil, Asr, Tebbet gibi) ve akşama kadar ezberleme challenge’ı yap. Yarın da olur, kocan seni dinlemek için her zaman hazır!" },
      { image: "haftalik-ezber", text: "Kısa veya orta uzunlukta bir sure seç (Nasr, Zilzal gibi) veya bir surenin bir kısmını seç. Bu hafta kendine onu ezberleme hedefi koy ve hafta sonu kocana dinlet!" },
    ],
  },
  {
    id: "hadis", name: "Hadis Oku", x: 143, y: 240, tint: "#ffcf93",
    ideas: [
      { image: "hadis", text: "Bir hadis kitabından güzel ahlakla ilgili tek bir hadis oku. Sonra onu hayatına katmanın yollarını düşün…" },
      { image: "hadis-cay", text: "Riyâzü’s-Sâlihîn’den sevdiğin bir konu ile ilgili bir hadis seç. Akşam çayımızı içerken bana da anlatır mısın?" },
      { image: "riyaz", text: "Riyaz’ı üç kere aç ve üç defasında da rastgele bir hadisi oku. Seni en çok etkileyeni benimle de paylaş." },
      { image: "sahabe", text: "Hayatu’s-Sahabe’den ilgini çeken bir başlık bul ve o başlıktaki hadisleri oku. Seni etkileyenleri benimle de paylaş." },
      { image: "uc-hadis", text: "Şu an okuduğun hadis kitabında (Mişkat vb.) kaldığın yerden itibaren 3 hadis daha oku. Seni etkileyenleri benimle de paylaş." },
    ],
  },
  {
    id: "yuruyus", name: "Yürüyüş Yap", x: 37, y: 350, tint: "#b4dd94",
    ideas: [
      { image: "yuruyus-bandi", text: "Ayakkabılarını giyip 15 dakika yürüyüş bandında yürü. Harika hissedeceksin!" },
      { image: "millet-bahcesi", text: "Eğer hava güzelse millet bahçesinde bir tur atalım mı? Sor bakayım müsait miyim :)" },
    ],
  },
  {
    id: "spor", name: "Spor Yap", x: 143, y: 350, tint: "#a0dfdc",
    ideas: [
      { image: "egzersiz", text: "YouTube’dan 15 - 20 dakikalık bir egzersiz videosu aç ve kendi hızında eşlik et. Harika hissedeceksin!" },
      { image: "spor", text: "Matını ser, omuzlarını ve sırtını rahatlatacak 15 dakikalık bir esneme yap. En sevdiğin vidolar da sana eşlik etsin." },
      { image: "ritim", text: "Bugün salon senin stüdyon! Sevdiğin üç hareketli videoyu aç, ritme ayak uydur!" },
    ],
  },
  {
    id: "ara", name: "Bir Sevdiğini Ara", x: 39, y: 426, tint: "#ffbfcf",
    ideas: [
      { image: "ara", text: "Ailenden birini veya bir sevdiğini ara, ona Allah için onu sevdiğini söyle. Arşın gölgesinden yerini ayırt!" },
      { image: "cocukluk", text: "Ailenden birini ara ve çocukluğundan bir hikâye anlatmasını iste. Belki de bugün hiç duymadığın bir aile hatırasını öğrenirsin." },
      { image: "goruntulu-ara", text: "Aileni görüntülü arayıp selam ver, hallerini hatırlarını sor, sonra da iyi dileklerle ve dualarla konuşmayı bitir. Hepsi bu kadar :)" },
    ],
  },
  {
    id: "bulmaca", name: "Bulmaca Çöz", x: 141, y: 426, tint: "#c7bcf0",
    ideas: [
      { image: "bilmece", text: "ChatGPT’den sana bulmacalar hazırlamasını söyle ve 15 - 20 dakika bunları çöz. Takıldıklarını bana sorabilirsin :)" },
      { image: "kelime", text: "Bir kâğıda uzun bir kelime yaz (mesela TELEFON veya HANIMELİ). Bu kelimedeki harflerin her birini sadece bir kez kullanarak kaç farklı kelime yazabilirsin?" },
      { image: "minyatur", text: "Yarım kalan bir yapbozun, legon veya minyatürün varsa masaya yay. Bir fincan kahve eşliğinde sadece bir kısmını tamamlamayı dene. Eğer yoksa kocandan iste :)" },
    ],
  },
  {
    id: "boyama", name: "Boyama Yap", x: 41, y: 502, tint: "#ffcfac",
    ideas: [
      { image: "cicek-ciz", text: "Üç renk kalem seç ve kâğıda minik bir çiçek bahçesi çiz. Yeteneğini konuştur ve şaheserini kocana da göster!" },
      { image: "tarif-defteri", text: "Tarif defterine sadece tarifi yazmak yerine bu sefer resmini de çiz. Smoothie veya pasta, hepsi harika görünecektir!" },
      { image: "boyama-kitabi", text: "Boyama kitabın varsa bir sayfasını boya, yoksa da kocandan iste :)" },
    ],
  },
  {
    id: "youtube", name: "YouTube İzle", x: 139, y: 502, tint: "#a6ceeb",
    ideas: [
      { title: "İstanbul’da Yürüyüş: Sultanahmet’ten Beyoğlu’na", image: "sehir", videoId: "D8teMraoXuk", text: "Birlikte gitmek istediğin bir şehrin yürüyüş videosunu aç. Çayını alıp 15 dakikalık bir geziye çık." },
      { title: "Çömlek Yapımını Seyretmek Bile Ayrı Bir Keyif", image: "atolye", videoId: "sDgvzDSUBf8", text: "Bugün küçük bir atölyeye konuk ol. YouTube’da bir el sanatçısının eseri üzerinde uğraşmasını izle." },
      { title: "Göbeklitepe", image: "belgesel", videoId: "QwYFR0dlEcU", text: "Merak ettiğin herhangi bir şey hakkında (ülke, hayvan, insan…) kısa bir belgesel seç. Öğrendiğin en şaşırtıcı şeyi akşam bana da anlat!" },
      { title: "Askıda Ekmek", image: "video-askida-ekmek", videoId: "FE_4avYwQQk", text: "DiyanetTV’nin Ramazan dizisi Şefkat Medeniyeti’nde, bir ekmeği paylaşarak yaşatılan yardımlaşma geleneğini keşfet." },
      { title: "Felak ve Nâs Sûresi – Mealli", image: "video-felak-nas", videoId: "Gvt691pykJU", text: "DiyanetTV’den Felak ve Nâs surelerinin tilavetini dinle, Türkçe meallerini de takip et." },
      { title: "Barış Manço Sizlerle", image: "video-baris-manco", videoId: "jBX-UbiIEKc", text: "TRT Arşiv’de 1986’ya dön. Barış Manço’nun çocuklarla disketler ve bilgisayarlar üzerine yaptığı neşeli sohbete kulak ver." },
      { title: "Karavanla Çeşme’de Sakin Bir Gün", image: "video-cesme-karavan", videoId: "EvR9GAKjA18", text: "Trail of Us’la Çeşme sahiline uğra; karavan mutfağında taze fasulye pişen sakin bir güne eşlik et." },
      { title: "Evde 24 Saat: Günlük Rutinim", image: "video-gunluk-rutin", videoId: "pObrFwBWQh0", text: "Lina Çetinkaya’nın günlük vloguna uğra: evde yemek, parka kısa bir yürüyüş ve ailece voleybol." },
      { title: "Küçük Prens – OKU", image: "video-kucuk-prens", videoId: "exsCC1_jHIw", text: "Çayını al; Barış Özcan’dan Küçük Prens ile tilkinin dostluğunu anlatan bir bölüm dinle." },
    ],
  },
];

export function nextIndex(count, previous) {
  if (previous === undefined) return Math.floor(Math.random() * count);
  return (previous + 1 + Math.floor(Math.random() * (count - 1))) % count;
}

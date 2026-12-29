// Coordinates are the thresholds of the houses, in village units.
export const activities = [
  {
    id: "tarif", name: "Tarif Dene", x: 90, y: 88, tint: "#ffc5bf",
    ideas: [
      { title: "Bebe Bisküvülü Smoothie", image: "smoothie", text: "Bir muz, birkaç bebe bisküvisi ve soğuk süt… Üstüne de bir tutam tarçın. Çocukluğunun tadı bir bardakta!" },
      { title: "Çilekli Protein Shake", image: "shake", text: "Bir avuç çilek, süzme yoğurt ve sütle pembe bir shake yap. Bir kaşık fıstık ezmesi de çok yakışır." },
      { title: "Bardakta Tiramisu", image: "tiramisu", text: "Biraz kahve, labne, birkaç kedi dili bisküvi ve bol kakao. İki küçük bardak hazırlasan, birini de bana ayırsan?" },
      { title: "Buzlu Muzlu Latte", image: "latte", text: "Olgun bir muz, soğuk süt, bir fincan espresso ve bol buzla kendi kahve dükkânını aç. İlk müşterin ben olayım!" },
      { title: "Çilekli Yoğurt Kırıkları", image: "yogurt", text: "Ballı yoğurdu yağlı kâğıda yay. Üstüne çilek dilimleri ve bitter çikolata serp. Dondurup kırınca çıtır çıtır!" },
      { title: "Hurma Topları", image: "hurma", text: "Hurma, ceviz ve kakaoyla lokmalık toplar yap. Hindistan cevizine bulayınca minik kartoplarına benziyorlar." },
    ],
  },
  {
    id: "kitap", name: "Kitap Oku", x: 39, y: 164, tint: "#ffc98c",
    ideas: [
      { text: "Çayını demle, en rahat köşene yerleş. Çayın soğuyana kadar yarım kalan kitabından birkaç sayfa oku." },
      { text: "Çok sevdiğin bir kitabı raftan indir. Altını çizdiğin bir cümleyi bul ve o sayfayı yeniden oku. Bakalım bugün sana ne söyleyecek?" },
      { text: "Gözün hep raftaki o kitaba takılıyor ya… Bugün ilk on sayfasına bir şans ver. Belki akşama bana anlatacak bir hikâyen olur." },
    ],
  },
  {
    id: "kuran", name: "Kur'an Oku", x: 141, y: 164, tint: "#a6dfc7",
    ideas: [
      { text: "Kendine 10–20 dakika ayırıp Kur’an’dan 1–5 sayfa oku. Rabbim okuduğun her harfe sevap, kalbine de huzur versin." },
      { text: "Bugün sevdiğin bir sureyi yavaşça oku. Ardından mealine bakıp kalbine en çok dokunan ayetin üzerinde biraz dur." },
      { text: "Mushafını açıp kaldığın yerden bir sayfa oku. Sonra ellerini açıp bugün içinden geçenleri Rabbine anlat." },
    ],
  },
  {
    id: "sure", name: "Sure Ezberle", x: 37, y: 240, tint: "#b6b4ef",
    ideas: [
      { text: "Ezberlemek istediğin sureden tek bir ayet seç. Önce birkaç kez yüzünden oku, sonra gözlerini kapatıp tekrar et. Bugünlük bir ayet bile ne güzel." },
      { text: "Uzun zamandır okumadığın kısa bir sureyi ezberden okumayı dene. Takıldığın yere mushaftan bakıp birkaç kez tekrarla." },
      { text: "Bugün Asr suresine 10 dakika ayır. Önce mealini oku, sonra ayetleri birer birer ezberlemeyi dene. Akşam birlikte tekrar edelim mi?" },
    ],
  },
  {
    id: "hadis", name: "Hadis Oku", x: 143, y: 240, tint: "#ffcf93",
    ideas: [
      { text: "Bir hadis kitabından güzel ahlakla ilgili tek bir hadis oku. Bugün onu hayatına katmanın en küçük yolu ne olabilir?" },
      { text: "Riyâzü’s-Sâlihîn’den merhametle ilgili bir hadis seç. Açıklamasını da oku. Akşam çayımızı içerken bana da anlatır mısın?" },
      { text: "Peygamberimizin aile hayatıyla ilgili bir hadis oku. Evimizde de yaşatmak isteyeceğin bir güzellik var mı?" },
    ],
  },
  {
    id: "yuruyus", name: "Yürüyüş Yap", x: 37, y: 350, tint: "#b4dd94",
    ideas: [
      { text: "Ayakkabılarını giyip 15 dakika yürüyüşe çık. Yol boyunca gördüğün en güzel rengi aklında tut, akşam ben tahmin edeyim." },
      { text: "Her zamanki yolundan bir sokak önce dön. Belki çiçekli bir balkon, belki de sana selam verecek bir kedi bulursun." },
      { text: "Yakındaki bir parka kadar yürü. Kulaklığını bugün evde bırak; biraz da ağaçların arasından gelen sesleri dinle." },
    ],
  },
  {
    id: "spor", name: "Spor Yap", x: 143, y: 350, tint: "#a0dfdc",
    ideas: [
      { text: "YouTube’dan 20 dakikalık bir egzersiz videosu aç ve kendi hızında eşlik et. Sonunda o güzel esneme anı var ya, işte onun için bile değer!" },
      { text: "Matını ser, omuzlarını ve sırtını rahatlatacak 10 dakikalık bir esneme yap. En sevdiğin sakin şarkı da sana eşlik etsin." },
      { text: "Bugün salon senin stüdyon! Sevdiğin üç hareketli şarkıyı aç, ritme ayak uydur. Son şarkıda biraz yavaşlayıp nefeslen." },
    ],
  },
  {
    id: "ara", name: "Bir Sevdiğini Ara", x: 39, y: 426, tint: "#ffbfcf",
    ideas: [
      { text: "Sesini özlediğin biri var mı? “Bugün aklıma geldin, sesini duymak istedim” diye ara. Bazen günün en güzel sürprizi bu kadarcık." },
      { text: "Eski bir arkadaşını ara. Birlikte çok güldüğünüz bir anıyı “Hatırlıyor musun?” diye anlat. Bakalım o neleri hatırlıyor." },
      { text: "Ailenden birini ara ve çocukluğundan bir hikâye anlatmasını iste. Belki de bugün hiç duymadığın bir aile hatırasını öğrenirsin." },
    ],
  },
  {
    id: "bulmaca", name: "Bulmaca Çöz", x: 141, y: 426, tint: "#c7bcf0",
    ideas: [
      { text: "Bir kalem kapıp gazetedeki ya da dergideki çengel bulmacayı aç. Kolaylardan başla. En zor soruyu bana sakla, birlikte düşünürüz." },
      { text: "Bir kâğıda “HANIMELİ” yaz. Bu harfleri birer kez kullanarak kaç farklı kelime bulabilirsin? İlk kelime benden: elma." },
      { text: "Yarım kalan bir yapbozun varsa masaya yay. Bir fincan kahve eşliğinde sadece bir köşesini tamamlamayı dene." },
    ],
  },
  {
    id: "boyama", name: "Boyama Yap", x: 41, y: 502, tint: "#ffcfac",
    ideas: [
      { text: "Üç renk kalem seç ve kâğıda minik bir çiçek bahçesi çiz. Bugün yapraklar pembe, papatyalar mavi olabilir." },
      { text: "Bir parça kartonu kitap ayracı boyutunda kes. Üzerini sevdiğin renklerle boya, köşesine de ikimizin baş harflerini gizle." },
      { text: "Defterine sevdiğin kupanın şeklini çiz. İçini minik kirazlarla, kalplerle ya da çizgilerle süsle. Böyle bir kupamız olsa güzel olmaz mıydı?" },
    ],
  },
  {
    id: "youtube", name: "YouTube İzle", x: 139, y: 502, tint: "#a6ceeb",
    ideas: [
      { text: "Birlikte gitmek istediğin bir şehrin yürüyüş videosunu aç. Çayını alıp 15 dakikalık bir geziye çık. İlk durağımız neresi olsun?" },
      { text: "Bugün küçük bir atölyeye konuk ol. YouTube’da bir seramik ustasının çamuru kupaya dönüştürdüğü kısa bir video izle." },
      { text: "Merak ettiğin bir hayvan hakkında kısa bir doğa belgeseli seç. Öğrendiğin en şaşırtıcı şeyi akşam bana da anlat!" },
    ],
  },
];

export function nextIndex(count, previous) {
  if (previous === undefined) return Math.floor(Math.random() * count);
  return (previous + 1 + Math.floor(Math.random() * (count - 1))) % count;
}

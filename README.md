# Bugün Ne Yapsam?

Çiçek Köyü'nde 11 ev, 38 fikir. Bir kapı seç, resimli notunu oku ve telefonu bir kenara bırak. Oyunda süre tutmak, puan toplamak ya da görev tamamlamak yok.

## Nasıl oynanır

- **Peçeni tak** ve **Peçeni çıkar** ile karakterinin görünümünü değiştir. Seçimin bu cihazda hatırlanır.
- **Köye gir** ile gezintiye başla. Yola dokunarak, sol alttaki çubuğu sürükleyerek veya yön tuşlarıyla yürü.
- Bir eve ya da tabelasına dokun. Karakter kapıya yürüyünce not açılır. Kapıya kendin yaklaşırsan sağ altta evin adı belirir.
- **Başka bir fikir** ile aynı evdeki diğer önerilere göz at. **Köye dön** ile kaldığın kapıdan devam et.
- Köydeki **Şaşırt beni** düğmesi doğrudan rastgele bir evden öneri getirir.

Kapılar: Kitap Oku, Kur'an Oku, Tarif Dene, Yürüyüş Yap, Bir Sevdiğini Ara, Sure Ezberle, Hadis Oku, Spor Yap, Bulmaca Çöz, Boyama Yap, YouTube İzle.

Her önerinin kendine ait bir resmi var. `js/content.js` içinde her notun `text` alanı öneriyi, `image` alanı ise `art/ideas/` içindeki PNG dosyasının uzantısız adını belirtir. Tariflerde ayrıca `title` alanı bulunur. Evlerin resimleri `art/houses/` içindedir.

## iPhone’a yüklemek

1. [Oyunu](https://mustafaocakxyz.github.io/bugunneyapsak/) Safari’de aç.
2. **Paylaş → Ana Ekrana Ekle** seçeneğine dokun. Gösteriliyorsa **Web Uygulaması Olarak Aç** seçeneği açık kalsın.
3. Oyunu ana ekrandaki simgeden başlat. **Hatırlatmalar** menüsünde çevrimdışı oyunun hazır olup olmadığını görebilirsin.

Bildirim hizmeti bağlıysa aynı menüde günlük hatırlatmayı açıp cihazının yerel saatine göre zamanı seçebilirsin. iPhone bildirimleri iOS 16.4 ve sonrasında ana ekrana eklenmiş uygulamada çalışır. Hatırlatmalar için internet gerekir; oyun çevrimdışı da açılır.

## Yerelde açmak

```bash
python3 -m http.server 8765
```

Sonra `http://127.0.0.1:8765` adresini aç.

Oyun için Node.js veya derleme gerekmez. Oyun dosyaları değiştiğinde Node.js 22.7+ ile `node scripts/offline-assets.mjs` çalıştırıp üretilen `offline-assets.js` dosyasını da kaydet. Ardından `node --test` ile çevrimdışı dosyaları, evleri, görselleri ve yürüyüş yollarını kontrol et.

## GitHub Pages

Bu klasör olduğu gibi yayınlanır. Pages kaynağı `main` dalının köküdür. Site adresi `https://mustafaocakxyz.github.io/bugunneyapsak/` olur. CSS, yazı tipleri ve betikler göreli yollar kullanır.

Kurulu uygulama internete bağlandığında yeni sürümü kontrol eder. Hazır olduğunda **Hatırlatmalar → Yeni sürümü aç** seçeneğiyle geçebilir veya oyunu kapatıp yeniden açabilirsin.

Günlük bildirimlerin ücretsiz Cloudflare Worker kurulumu `notifications/README.md` dosyasındadır. Worker bağlanana kadar oyunu yükleme ve çevrimdışı oynama çalışır; hatırlatma ayarları etkinleşmez.

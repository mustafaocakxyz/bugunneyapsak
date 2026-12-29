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

## Yerelde açmak

```bash
python3 -m http.server 8765
```

Sonra `http://127.0.0.1:8765` adresini aç.

Evleri, görselleri ve yürüyüş yollarını kontrol etmek için Node.js 22.7+ ile `node --test` çalıştır. Oyun için Node.js veya derleme gerekmez.

## GitHub Pages

Bu klasör olduğu gibi yayınlanır. Pages kaynağı `main` dalının köküdür. Site adresi `https://mustafaocakxyz.github.io/bugunneyapsak/` olur. CSS, yazı tipleri ve betikler göreli yollar kullanır.

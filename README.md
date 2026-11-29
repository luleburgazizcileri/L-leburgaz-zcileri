# Timsah Obası — Dijital Karargâh

Bu klasör; mobil uyumlu arayüz, Supabase kimlik doğrulaması ve ortak veritabanı bağlantısı için başlangıç projesidir.

## İçerik
- `index.html`: Giriş ekranı ve karargâh sayfaları
- `style.css`: Orman yeşili / altın sarısı, mobil uyumlu tasarım
- `app.js`: Giriş, duyurular, toplantılar, yoklama, marş sözleri ve oba panosu işlemleri
- `supabase/schema.sql`: Tablolar ve Row Level Security (RLS) kuralları

## Gerçek kullanıma açmak için gereken kurulum

Bu dosyalar tek başına internette ortak veritabanı oluşturmaz. Supabase projesi ve siteyi barındıracağın bir web alanı gerekir.

1. Bir yetişkin/oba sorumlusu eşliğinde Supabase üzerinde yeni bir proje oluştur.
2. Supabase Dashboard > SQL Editor bölümünde `supabase/schema.sql` dosyasını çalıştır.
3. Project Settings > API bölümünden **Project URL** ve **anon/public key** değerlerini al.
4. `app.js` dosyasındaki `SUPABASE_URL` ve `SUPABASE_ANON_KEY` alanlarına bunları ekle. `service_role` veya secret key'i ASLA tarayıcı koduna koyma.
5. Supabase Authentication > Providers bölümünde Email girişini açık bırak. Genel kullanıcı kaydını kapat (Disable sign-ups). Oba yöneticisi üyeleri Authentication > Users bölümünden davet etsin.
6. Davet edilen kullanıcıların profili otomatik açılır. Profil tablosunda `display_name` alanını düzenle.
7. İlk yönetici için Authentication > Users içinden kullanıcı UUID'sini al; SQL Editor'de şu komutu kendi UUID'n ile çalıştır:
   `update public.profiles set role='admin', display_name='Oba Başı' where id='UUID-BURAYA';`
8. Dosyaları HTTPS destekleyen bir statik site barındırma servisine yükle (ör. Netlify, Cloudflare Pages veya GitHub Pages). `index.html`, `style.css`, `app.js` aynı klasörde kalmalı.

## Önemli güvenlik ve mahremiyet
- Sadece davetli hesaplar kullanın; üyelik listesini veya giriş bilgilerini herkese açık paylaşmayın.
- Üyeler için mümkünse kişisel olmayan kullanıcı adları ve grup tarafından yönetilen e-posta hesapları tercih edin. Ev adresi, telefon, okul, doğum tarihi gibi gereksiz kişisel bilgileri eklemeyin.
- Üyelerin yaşları küçükse hesap açma ve veri saklama işini veli/öğretmen/izci lideri gözetiminde yürütün.
- Marş sözlerini yalnızca obanın paylaşma izni olan veya telif koşullarına uygun metinlerden ekleyin.
- `anon/public key` istemci tarafında kullanılabilir; güvenliği RLS politikaları sağlar. `service_role` anahtarı hiçbir zaman paylaşılmaz.
- Bu örnek özel mesajlaşma değil, üyelerin görebildiği ortak bir **oba panosu** sağlar. Gerçek bire bir sohbet, dosya yükleme, bildirim ve denetim kayıtları için ek geliştirme gerekir.

## Özellikler
- E-posta ve şifre ile giriş
- Üyelere özel veritabanı erişimi (RLS)
- Oba yöneticisi rolü
- Duyuru yayınlama
- Toplantı oluşturma ve yoklama alma
- Üyenin kendi katılım geçmişini görmesi
- Marş sözleri kütüphanesi
- Üyelerin ortak mesaj panosu

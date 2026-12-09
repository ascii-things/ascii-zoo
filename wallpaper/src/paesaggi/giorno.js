  // ==== paesaggio: giorno ====
  // Giorno e notte: il cielo di adesso. Il sole è dove è davvero a quest'ora (giorno
  // dell'anno e ora del PC), con il suo arco della giornata puntinato: di notte le stelle e la
  // luna con la sua fase, poi l'ora blu, l'alba dalla parte di sinistra, il giorno con le
  // nuvole, il tramonto a destra. Il posto sulla Terra è quello scelto nell'app (finestra
  // Impostazioni…), se no lo si ricava dal fuso orario del PC: per ogni fuso del database IANA
  // le coordinate della sua città (zone1970.tab), senza internet. Con il sole basso, poco
  // sopra l'orizzonte, l'ora d'oro: il cielo vicino all'orizzonte e le creste dalla parte del
  // sole si fanno dorati. Sotto il cielo un ambiente a scelta (w.ambiente, dall'app): colline,
  // montagna, pianura, mare, deserto o paese, ognuno con i suoi due colori del terreno.
  scena({
    id: 'giorno', nome: 'Giorno e notte',
    colori: ['#0e1430', '#243a74', '#3f7fcc', '#9cc9ee', '#ff9c52', '#ff6f8c', '#e2483c', '#fff2b0',
             '#ffd257', '#e6e9f2', '#dce6ff', '#3f6e4a', '#2a4a32', '#e2e6ef', '#a3afd2', '#4b5878'],
    puntino: '#ffd257',
    // i fusi del database IANA con le coordinate della loro città ("nome lat lon"), e i nomi
    // vecchi che sono lo stesso fuso ("vecchio=nuovo"), da zone1970.tab e tzdata.zi (una
    // funzione: scena() della scena tiene solo le funzioni)
    fusi: function () {
      return 'Africa/Abidjan 5.3 -4|Africa/Algiers 36.8 3|Africa/Bissau 11.8 -15.6|Africa/Cairo 30.1 31.2|Africa/Casablanca 33.6 -7.6|Africa/Ceuta 35.9 -5.3|Africa/El_Aaiun 27.1 -13.2|Africa/Johannesburg -26.2 28|Africa/Juba 4.8 31.6|Africa/Khartoum 15.6 32.5|Africa/Lagos 6.5 3.4|Africa/Maputo -26 32.6|Africa/Monrovia 6.3 -10.8|Africa/Nairobi -1.3 36.8|Africa/Ndjamena 12.1 15.1|Africa/Sao_Tome 0.3 6.7|Africa/Tripoli 32.9 13.2|Africa/Tunis 36.8 10.2|Africa/Windhoek -22.6 17.1|America/Adak 51.9 -176.7|America/Anchorage 61.2 -149.9|America/Araguaina -7.2 -48.2|America/Argentina/Buenos_Aires -34.6 -58.5|America/Argentina/Catamarca -28.5 -65.8|America/Argentina/Cordoba -31.4 -64.2|America/Argentina/Jujuy -24.2 -65.3|America/Argentina/La_Rioja -29.4 -66.8|America/Argentina/Mendoza -32.9 -68.8|America/Argentina/Rio_Gallegos -51.6 -69.2|America/Argentina/Salta -24.8 -65.4|America/Argentina/San_Juan -31.5 -68.5|America/Argentina/San_Luis -33.3 -66.3|America/Argentina/Tucuman -26.8 -65.2|America/Argentina/Ushuaia -54.8 -68.3|America/Asuncion -25.3 -57.7|America/Bahia -13 -38.5|America/Bahia_Banderas 20.8 -105.2|America/Barbados 13.1 -59.6|America/Belem -1.4 -48.5|America/Belize 17.5 -88.2|America/Boa_Vista 2.8 -60.7|America/Bogota 4.6 -74.1|America/Boise 43.6 -116.2|America/Cambridge_Bay 69.1 -105.1|America/Campo_Grande -20.4 -54.6|America/Cancun 21.1 -86.8|America/Caracas 10.5 -66.9|America/Cayenne 4.9 -52.3|America/Chicago 41.9 -87.7|America/Chihuahua 28.6 -106.1|America/Ciudad_Juarez 31.7 -106.5|America/Costa_Rica 9.9 -84.1|America/Coyhaique -45.6 -72.1|America/Cuiaba -15.6 -56.1|America/Danmarkshavn 76.8 -18.7|America/Dawson 64.1 -139.4|America/Dawson_Creek 55.8 -120.2|America/Denver 39.7 -105|America/Detroit 42.3 -83|America/Edmonton 53.5 -113.5|America/Eirunepe -6.7 -69.9|America/El_Salvador 13.7 -89.2|America/Fort_Nelson 58.8 -122.7|America/Fortaleza -3.7 -38.5|America/Glace_Bay 46.2 -60|America/Goose_Bay 53.3 -60.4|America/Grand_Turk 21.5 -71.1|America/Guatemala 14.6 -90.5|America/Guayaquil -2.2 -79.8|America/Guyana 6.8 -58.2|America/Halifax 44.6 -63.6|America/Havana 23.1 -82.4|America/Hermosillo 29.1 -111|America/Indiana/Indianapolis 39.8 -86.2|America/Indiana/Knox 41.3 -86.6|America/Indiana/Marengo 38.4 -86.3|America/Indiana/Petersburg 38.5 -87.3|America/Indiana/Tell_City 38 -86.8|America/Indiana/Vevay 38.7 -85.1|America/Indiana/Vincennes 38.7 -87.5|America/Indiana/Winamac 41.1 -86.6|America/Inuvik 68.3 -133.7|America/Iqaluit 63.7 -68.5|America/Jamaica 18 -76.8|America/Juneau 58.3 -134.4|America/Kentucky/Louisville 38.3 -85.8|America/Kentucky/Monticello 36.8 -84.8|America/La_Paz -16.5 -68.2|America/Lima -12.1 -77|America/Los_Angeles 34.1 -118.2|America/Maceio -9.7 -35.7|America/Managua 12.2 -86.3|America/Manaus -3.1 -60|America/Martinique 14.6 -61.1|America/Matamoros 25.8 -97.5|America/Mazatlan 23.2 -106.4|America/Menominee 45.1 -87.6|America/Merida 21 -89.6|America/Metlakatla 55.1 -131.6|America/Mexico_City 19.4 -99.2|America/Miquelon 47 -56.3|America/Moncton 46.1 -64.8|America/Monterrey 25.7 -100.3|America/Montevideo -34.9 -56.2|America/New_York 40.7 -74|America/Nome 64.5 -165.4|America/Noronha -3.9 -32.4|America/North_Dakota/Beulah 47.3 -101.8|America/North_Dakota/Center 47.1 -101.3|America/North_Dakota/New_Salem 46.8 -101.4|America/Nuuk 64.2 -51.7|America/Ojinaga 29.6 -104.4|America/Panama 9 -79.5|America/Paramaribo 5.8 -55.2|America/Phoenix 33.4 -112.1|America/Port-au-Prince 18.5 -72.3|America/Porto_Velho -8.8 -63.9|America/Puerto_Rico 18.5 -66.1|America/Punta_Arenas -53.1 -70.9|America/Rankin_Inlet 62.8 -92.1|America/Recife -8.1 -34.9|America/Regina 50.4 -104.7|America/Resolute 74.7 -94.8|America/Rio_Branco -10 -67.8|America/Santarem -2.4 -54.9|America/Santiago -33.5 -70.7|America/Santo_Domingo 18.5 -69.9|America/Sao_Paulo -23.5 -46.6|America/Scoresbysund 70.5 -22|America/Sitka 57.2 -135.3|America/St_Johns 47.6 -52.7|America/Swift_Current 50.3 -107.8|America/Tegucigalpa 14.1 -87.2|America/Thule 76.6 -68.8|America/Tijuana 32.5 -117|America/Toronto 43.6 -79.4|America/Vancouver 49.3 -123.1|America/Whitehorse 60.7 -135.1|America/Winnipeg 49.9 -97.2|America/Yakutat 59.5 -139.7|Antarctica/Casey -66.3 110.5|Antarctica/Davis -68.6 78|Antarctica/Macquarie -54.5 158.9|Antarctica/Mawson -67.6 62.9|Antarctica/Palmer -64.8 -64.1|Antarctica/Rothera -67.6 -68.1|Antarctica/Troll -72 2.5|Antarctica/Vostok -78.4 106.9|Asia/Almaty 43.2 77|Asia/Amman 31.9 35.9|Asia/Anadyr 64.8 177.5|Asia/Aqtau 44.5 50.3|Asia/Aqtobe 50.3 57.2|Asia/Ashgabat 38 58.4|Asia/Atyrau 47.1 51.9|Asia/Baghdad 33.4 44.4|Asia/Baku 40.4 49.9|Asia/Bangkok 13.8 100.5|Asia/Barnaul 53.4 83.8|Asia/Beirut 33.9 35.5|Asia/Bishkek 42.9 74.6|Asia/Chita 52 113.5|Asia/Colombo 6.9 79.8|Asia/Damascus 33.5 36.3|Asia/Dhaka 23.7 90.4|Asia/Dili -8.6 125.6|Asia/Dubai 25.3 55.3|Asia/Dushanbe 38.6 68.8|Asia/Famagusta 35.1 34|Asia/Gaza 31.5 34.5|Asia/Hebron 31.5 35.1|Asia/Ho_Chi_Minh 10.8 106.7|Asia/Hong_Kong 22.3 114.2|Asia/Hovd 48 91.7|Asia/Irkutsk 52.3 104.3|Asia/Jakarta -6.2 106.8|Asia/Jayapura -2.5 140.7|Asia/Jerusalem 31.8 35.2|Asia/Kabul 34.5 69.2|Asia/Kamchatka 53 158.7|Asia/Karachi 24.9 67|Asia/Kathmandu 27.7 85.3|Asia/Khandyga 62.7 135.6|Asia/Kolkata 22.5 88.4|Asia/Krasnoyarsk 56 92.8|Asia/Kuching 1.6 110.3|Asia/Macau 22.2 113.5|Asia/Magadan 59.6 150.8|Asia/Makassar -5.1 119.4|Asia/Manila 14.6 121|Asia/Nicosia 35.2 33.4|Asia/Novokuznetsk 53.8 87.1|Asia/Novosibirsk 55 82.9|Asia/Omsk 55 73.4|Asia/Oral 51.2 51.4|Asia/Pontianak -0 109.3|Asia/Pyongyang 39 125.8|Asia/Qatar 25.3 51.5|Asia/Qostanay 53.2 63.6|Asia/Qyzylorda 44.8 65.5|Asia/Riyadh 24.6 46.7|Asia/Sakhalin 47 142.7|Asia/Samarkand 39.7 66.8|Asia/Seoul 37.5 127|Asia/Shanghai 31.2 121.5|Asia/Singapore 1.3 103.8|Asia/Srednekolymsk 67.5 153.7|Asia/Taipei 25.1 121.5|Asia/Tashkent 41.3 69.3|Asia/Tbilisi 41.7 44.8|Asia/Tehran 35.7 51.4|Asia/Thimphu 27.5 89.7|Asia/Tokyo 35.7 139.7|Asia/Tomsk 56.5 85|Asia/Ulaanbaatar 47.9 106.9|Asia/Urumqi 43.8 87.6|Asia/Ust-Nera 64.6 143.2|Asia/Vladivostok 43.2 131.9|Asia/Yakutsk 62 129.7|Asia/Yangon 16.8 96.2|Asia/Yekaterinburg 56.9 60.6|Asia/Yerevan 40.2 44.5|Atlantic/Azores 37.7 -25.7|Atlantic/Bermuda 32.3 -64.8|Atlantic/Canary 28.1 -15.4|Atlantic/Cape_Verde 14.9 -23.5|Atlantic/Faroe 62 -6.8|Atlantic/Madeira 32.6 -16.9|Atlantic/South_Georgia -54.3 -36.5|Atlantic/Stanley -51.7 -57.9|Australia/Adelaide -34.9 138.6|Australia/Brisbane -27.5 153|Australia/Broken_Hill -31.9 141.4|Australia/Darwin -12.5 130.8|Australia/Eucla -31.7 128.9|Australia/Hobart -42.9 147.3|Australia/Lindeman -20.3 149|Australia/Lord_Howe -31.6 159.1|Australia/Melbourne -37.8 145|Australia/Perth -31.9 115.8|Australia/Sydney -33.9 151.2|Europe/Andorra 42.5 1.5|Europe/Astrakhan 46.4 48|Europe/Athens 38 23.7|Europe/Belgrade 44.8 20.5|Europe/Berlin 52.5 13.4|Europe/Brussels 50.8 4.3|Europe/Bucharest 44.4 26.1|Europe/Budapest 47.5 19.1|Europe/Chisinau 47 28.8|Europe/Dublin 53.3 -6.2|Europe/Gibraltar 36.1 -5.3|Europe/Helsinki 60.2 25|Europe/Istanbul 41 29|Europe/Kaliningrad 54.7 20.5|Europe/Kirov 58.6 49.6|Europe/Kyiv 50.4 30.5|Europe/Lisbon 38.7 -9.1|Europe/London 51.5 -0.1|Europe/Madrid 40.4 -3.7|Europe/Malta 35.9 14.5|Europe/Minsk 53.9 27.6|Europe/Moscow 55.8 37.6|Europe/Paris 48.9 2.3|Europe/Prague 50.1 14.4|Europe/Riga 57 24.1|Europe/Rome 41.9 12.5|Europe/Samara 53.2 50.1|Europe/Saratov 51.6 46|Europe/Simferopol 45 34.1|Europe/Sofia 42.7 23.3|Europe/Tallinn 59.4 24.8|Europe/Tirane 41.3 19.8|Europe/Ulyanovsk 54.3 48.4|Europe/Vienna 48.2 16.3|Europe/Vilnius 54.7 25.3|Europe/Volgograd 48.7 44.4|Europe/Warsaw 52.2 21|Europe/Zurich 47.4 8.5|Indian/Chagos -7.3 72.4|Indian/Maldives 4.2 73.5|Indian/Mauritius -20.2 57.5|Pacific/Apia -13.8 -171.7|Pacific/Auckland -36.9 174.8|Pacific/Bougainville -6.2 155.6|Pacific/Chatham -44 -176.6|Pacific/Easter -27.1 -109.4|Pacific/Efate -17.7 168.4|Pacific/Fakaofo -9.4 -171.2|Pacific/Fiji -18.1 178.4|Pacific/Galapagos -0.9 -89.6|Pacific/Gambier -23.1 -134.9|Pacific/Guadalcanal -9.5 160.2|Pacific/Guam 13.5 144.8|Pacific/Honolulu 21.3 -157.9|Pacific/Kanton -2.8 -171.7|Pacific/Kiritimati 1.9 -157.3|Pacific/Kosrae 5.3 163|Pacific/Kwajalein 9.1 167.3|Pacific/Marquesas -9 -139.5|Pacific/Nauru -0.5 166.9|Pacific/Niue -19 -169.9|Pacific/Norfolk -29.1 168|Pacific/Noumea -22.3 166.4|Pacific/Pago_Pago -14.3 -170.7|Pacific/Palau 7.3 134.5|Pacific/Pitcairn -25.1 -130.1|Pacific/Port_Moresby -9.5 147.2|Pacific/Rarotonga -21.2 -159.8|Pacific/Tahiti -17.5 -149.6|Pacific/Tarawa 1.4 173|Pacific/Tongatapu -21.1 -175.2|America/Argentina/ComodRivadavia=America/Argentina/Catamarca|America/Atka=America/Adak|America/Buenos_Aires=America/Argentina/Buenos_Aires|America/Catamarca=America/Argentina/Catamarca|America/Cordoba=America/Argentina/Cordoba|America/Ensenada=America/Tijuana|America/Fort_Wayne=America/Indiana/Indianapolis|America/Godthab=America/Nuuk|America/Indianapolis=America/Indiana/Indianapolis|America/Jujuy=America/Argentina/Jujuy|America/Knox_IN=America/Indiana/Knox|America/Louisville=America/Kentucky/Louisville|America/Mendoza=America/Argentina/Mendoza|America/Montreal=America/Toronto|America/Nipigon=America/Toronto|America/Pangnirtung=America/Iqaluit|America/Porto_Acre=America/Rio_Branco|America/Rainy_River=America/Winnipeg|America/Rosario=America/Argentina/Cordoba|America/Santa_Isabel=America/Tijuana|America/Shiprock=America/Denver|America/Thunder_Bay=America/Toronto|America/Yellowknife=America/Edmonton|Asia/Ashkhabad=Asia/Ashgabat|Asia/Calcutta=Asia/Kolkata|Asia/Choibalsan=Asia/Ulaanbaatar|Asia/Chongqing=Asia/Shanghai|Asia/Chungking=Asia/Shanghai|Asia/Dacca=Asia/Dhaka|Asia/Harbin=Asia/Shanghai|Asia/Istanbul=Europe/Istanbul|Asia/Kashgar=Asia/Urumqi|Asia/Katmandu=Asia/Kathmandu|Asia/Macao=Asia/Macau|Asia/Rangoon=Asia/Yangon|Asia/Saigon=Asia/Ho_Chi_Minh|Asia/Tel_Aviv=Asia/Jerusalem|Asia/Thimbu=Asia/Thimphu|Asia/Ujung_Pandang=Asia/Makassar|Asia/Ulan_Bator=Asia/Ulaanbaatar|Atlantic/Faeroe=Atlantic/Faroe|Australia/ACT=Australia/Sydney|Australia/Canberra=Australia/Sydney|Australia/Currie=Australia/Hobart|Australia/LHI=Australia/Lord_Howe|Australia/NSW=Australia/Sydney|Australia/North=Australia/Darwin|Australia/Queensland=Australia/Brisbane|Australia/South=Australia/Adelaide|Australia/Tasmania=Australia/Hobart|Australia/Victoria=Australia/Melbourne|Australia/West=Australia/Perth|Australia/Yancowinna=Australia/Broken_Hill|Brazil/Acre=America/Rio_Branco|Brazil/DeNoronha=America/Noronha|Brazil/East=America/Sao_Paulo|Brazil/West=America/Manaus|Canada/Atlantic=America/Halifax|Canada/Central=America/Winnipeg|Canada/Eastern=America/Toronto|Canada/Mountain=America/Edmonton|Canada/Newfoundland=America/St_Johns|Canada/Pacific=America/Vancouver|Canada/Saskatchewan=America/Regina|Canada/Yukon=America/Whitehorse|Chile/Continental=America/Santiago|Chile/EasterIsland=Pacific/Easter|Cuba=America/Havana|Egypt=Africa/Cairo|Eire=Europe/Dublin|Europe/Belfast=Europe/London|Europe/Bratislava=Europe/Prague|Europe/Busingen=Europe/Zurich|Europe/Kiev=Europe/Kyiv|Europe/Mariehamn=Europe/Helsinki|Europe/Nicosia=Asia/Nicosia|Europe/Podgorica=Europe/Belgrade|Europe/San_Marino=Europe/Rome|Europe/Tiraspol=Europe/Chisinau|Europe/Uzhgorod=Europe/Kyiv|Europe/Vatican=Europe/Rome|Europe/Zaporozhye=Europe/Kyiv|GB=Europe/London|GB-Eire=Europe/London|Hongkong=Asia/Hong_Kong|Iran=Asia/Tehran|Israel=Asia/Jerusalem|Jamaica=America/Jamaica|Japan=Asia/Tokyo|Kwajalein=Pacific/Kwajalein|Libya=Africa/Tripoli|Mexico/BajaNorte=America/Tijuana|Mexico/BajaSur=America/Mazatlan|Mexico/General=America/Mexico_City|NZ=Pacific/Auckland|NZ-CHAT=Pacific/Chatham|Navajo=America/Denver|PRC=Asia/Shanghai|Pacific/Enderbury=Pacific/Kanton|Pacific/Johnston=Pacific/Honolulu|Pacific/Samoa=Pacific/Pago_Pago|Poland=Europe/Warsaw|Portugal=Europe/Lisbon|ROC=Asia/Taipei|ROK=Asia/Seoul|Singapore=Asia/Singapore|Turkey=Europe/Istanbul|US/Alaska=America/Anchorage|US/Aleutian=America/Adak|US/Arizona=America/Phoenix|US/Central=America/Chicago|US/East-Indiana=America/Indiana/Indianapolis|US/Eastern=America/New_York|US/Hawaii=Pacific/Honolulu|US/Indiana-Starke=America/Indiana/Knox|US/Michigan=America/Detroit|US/Mountain=America/Denver|US/Pacific=America/Los_Angeles|US/Samoa=Pacific/Pago_Pago|W-SU=Europe/Moscow';
    },
    // dove siamo: [latitudine, longitudine] in gradi
    posto: function (w) {
      if (w && w.postoScelto) return w.postoScelto.slice();
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* niente fuso: di massima */ }
      if (!this.tabellaFusi) {
        var t = this.tabellaFusi = {}, alias = [];
        this.fusi().split('|').forEach(function (r) {
          var u = r.indexOf('=');
          if (u > 0) { alias.push([r.slice(0, u), r.slice(u + 1)]); return; }
          var p = r.split(' ');
          t[p[0]] = [+p[1], +p[2]];
        });
        alias.forEach(function (a) { if (t[a[1]]) t[a[0]] = t[a[1]]; });
      }
      if (this.tabellaFusi[tz]) return this.tabellaFusi[tz].slice();
      // un fuso che non c'è: la longitudine dal fuso "d'inverno" (l'ora legale non conta), la
      // latitudine di massima dal nome
      var anno = new Date().getFullYear();
      var fuso = Math.max(new Date(anno, 0, 1).getTimezoneOffset(), new Date(anno, 6, 1).getTimezoneOffset());
      var sud = /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Fiji)|^America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Lima|La_Paz|Asuncion)|^Africa\/(Johannesburg|Maputo|Harare|Windhoek|Lusaka)/.test(tz);
      var nord = /^Europe\//.test(tz) ? 47 : 38;
      return [sud ? -30 : nord, -fuso / 4];
    },
    // il sole all'ora `d` (UTC): altezza in gradi, ora solare (0..24) e mezzogiorno, alba e
    // tramonto in ore solari (null se il sole non sorge o non tramonta, es. al circolo polare)
    sole: function (d, lat, lon) {
      var r = Math.PI / 180, inizio = Date.UTC(d.getUTCFullYear(), 0, 0), n = (d.getTime() - inizio) / 86400000;
      var decl = -23.44 * Math.cos(TAU / 365 * (n + 10));
      var B = TAU / 365 * (n - 81), eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
      var utc = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
      var solare = ((utc + lon / 15 + eot / 60) % 24 + 24) % 24;
      var alt = function (ora) {
        var h = (ora - 12) * 15 * r;
        return Math.asin(Math.sin(lat * r) * Math.sin(decl * r) + Math.cos(lat * r) * Math.cos(decl * r) * Math.cos(h)) / r;
      };
      // l'arco: alba e tramonto dove l'altezza è -0,83° (il bordo del sole, con la rifrazione)
      var c = (Math.sin(-0.83 * r) - Math.sin(lat * r) * Math.sin(decl * r)) / (Math.cos(lat * r) * Math.cos(decl * r));
      var mezzo = c <= -1 ? 12 : c >= 1 ? 0 : Math.acos(c) / r / 15;
      return { alt: alt(solare), ora: solare, alba: 12 - mezzo, tramonto: 12 + mezzo, altDi: alt, max: alt(12) };
    },
    // la luna: età in giorni (0 nuova, ~14,8 piena) e quanto è illuminata
    luna: function (d) {
      var eta = ((d.getTime() / 86400000 - 10962.76) % 29.530588 + 29.530588) % 29.530588; // 0 = luna nuova del 6/1/2000, 18:14 UTC
      return { eta: eta, luce: (1 - Math.cos(TAU * eta / 29.530588)) / 2 };
    },
    // i due colori del terreno (11 e 12) di ogni ambiente; null = ambiente che non c'è
    coloriTerreno: function (amb) {
      return {
        colline: ['#3f6e4a', '#2a4a32'], montagna: ['#7a86a0', '#1d4535'], pianura: ['#93a04e', '#4b7336'],
        mare: ['#2b6391', '#153c61'], deserto: ['#dcaa62', '#8a5733'], paese: ['#3f6e4a', '#d2c19c']
      }[amb] || null;
    },
    // Il terreno dell'ambiente scelto: dove finisce il cielo in ogni colonna (colli), dove
    // comincia il secondo piano (vicini) e quello che ogni ambiente ha in più (pini, alberi,
    // cactus, case); poi stelle e nuvole, che cambiano un po' da un ambiente all'altro
    terreno: function (w, s) {
      var amb = this.coloriTerreno(w.ambiente) ? w.ambiente : 'colline', W = w.cols, H = w.rows, x, k, n;
      s.ambiente = amb;
      s.ambienteDa = w.ambiente || '';
      var col = this.coloriTerreno(amb), pal = this.pal.slice();
      pal[11] = col[0]; pal[12] = col[1];
      if (w.ricolora) w.ricolora(this, pal);
      s.colli = []; s.vicini = []; s.colliF = []; s.viciniF = []; s.alberi = []; s.case = []; s.lampioni = []; s.stelle = []; s.nuvole = [];
      for (x = 0; x < W; x++) {
        var f1 = frattale(x * 0.02, 5, 4) - 0.5, f2 = frattale(x * 0.035, 9, 3) - 0.5, c, v;
        if (amb === 'montagna') {
          // creste alte e appuntite (rumore "a cresta"), davanti un crinale con il bosco
          var r = 1 - Math.abs(2 * frattale(x * 0.014, 3, 4) - 1);
          c = H * (0.7 - 0.4 * Math.pow(r, 1.3) + 0.035 * (frattale(x * 0.09, 7, 2) - 0.5)); v = H * (0.81 + f2 * 0.08);
        } else if (amb === 'pianura') {
          c = H * (0.7 + f1 * 0.012); v = H * 0.77;
        } else if (amb === 'mare') {
          c = H * 0.64; v = H * (0.92 + f2 * 0.05); // vicini: la spiaggia
        } else if (amb === 'deserto') {
          c = H * (0.7 + 0.05 * Math.sin(x * 0.05 + 1) * (0.6 + 1.6 * (f1 + 0.5)));
          v = H * (0.84 + 0.06 * Math.sin(x * 0.08 + 4) * (0.5 + 1.4 * (f2 + 0.5)));
        } else {
          c = H * (0.72 + f1 * 0.16); v = H * (0.84 + f2 * 0.12);
        }
        s.colli.push(Math.floor(c)); s.vicini.push(Math.max(Math.floor(v), Math.floor(c) + 1));
        s.colliF.push(c); s.viciniF.push(v);
      }
      if (amb === 'montagna') {
        for (x = Math.floor(w.rnd() * 3); x < W; x += 2 + Math.floor(w.rnd() * 3)) s.alberi.push(x, s.vicini[x], 4 + Math.floor(w.rnd() * 5));
      } else if (amb === 'pianura') {
        for (x = Math.floor(w.rnd() * 20); x < W; x += 12 + Math.floor(w.rnd() * 30)) s.alberi.push(x, s.colli[x], 1 + Math.floor(w.rnd() * 2));
      } else if (amb === 'deserto') {
        for (k = 0; k < 3; k++) { x = Math.floor(W * (0.12 + 0.3 * k + 0.12 * w.rnd())); s.alberi.push(x, s.vicini[x] + 1, 5 + Math.floor(w.rnd() * 4)); }
      } else if (amb === 'paese') {
        // le case in fondo, una accanto all'altra, con le vie in mezzo; un campanile
        var campanile = Math.floor(W * (0.3 + 0.4 * w.rnd()));
        for (x = -Math.floor(w.rnd() * 6); x < W;) {
          var larga = 7 + Math.floor(w.rnd() * 7), alta = Math.max(3, Math.round(H * (0.07 + 0.06 * w.rnd())));
          var torre = x <= campanile && x + larga > campanile;
          if (torre) { larga = 5; alta = Math.round(H * 0.24); }
          var casa = { x0: x, x1: x + larga - 1, cima: H - alta, tetto: torre ? 4 : 2 + Math.floor(w.rnd() * 2), torre: torre, finestre: [] };
          for (var fy = casa.cima + 1; fy < H - 1; fy += 2) {
            for (var fx = x + 1 + (larga % 2); fx < x + larga - 1; fx += 3) casa.finestre.push(fx, fy, w.rnd());
          }
          s.case.push(casa);
          x += larga;
          var via = 2 + Math.floor(w.rnd() * 3);
          if (w.rnd() < 0.6) s.lampioni.push(x + Math.floor(via / 2));
          x += via;
        }
      }
      // le stelle: di più sopra il deserto e in montagna, dove l'aria è limpida
      n = Math.round(W * H / 30 * (amb === 'deserto' ? 2 : amb === 'montagna' ? 1.4 : 1));
      for (k = 0; k < n; k++) s.stelle.push(Math.floor(w.rnd() * W), Math.floor(w.rnd() * H * 0.7), w.rnd() * TAU, 0.6 + 2 * w.rnd());
      n = amb === 'deserto' ? 2 : 5;
      for (k = 0; k < n; k++) s.nuvole.push({ x: w.rnd() * W, y: H * (0.1 + 0.3 * w.rnd()), l: 8 + 14 * w.rnd(), v: 0.4 + 0.6 * w.rnd() });
    },
    // la quota di finestre accese nel paese all'ora solare h (0..24): la sera tante, a notte fonda poche
    finestreAccese: function (h) {
      return h < 1 ? 0.35 : h < 5 ? 0.08 : h < 7 ? 0.25 : h < 17 ? 0.04 : h < 18.5 ? 0.3 : h < 23 ? 0.65 : 0.45;
    },
    // il terreno, sotto il cielo. `luce`: quanto è illuminato (di notte poco), `oro`: l'ora
    // d'oro, `rosso`: il crepuscolo
    disegnaTerra: function (w, s, put, C, A, t, luce, notte, oro, rosso, mattina) {
      var W = w.cols, H = w.rows, x, y, k, amb = s.ambiente, S = s.sole, a = S.alt;
      var dorata = function (x) { return oro > 0.3 && hash2(x, 7) < oro * (mattina ? 1 - x / W : x / W) * 1.4; };
      // il primo piano di colline (colline, paese), anche come sfondo delle case
      var colline = function (soloLontane) {
        for (x = 0; x < W; x++) {
          var d = dorata(x);
          for (y = s.colli[x]; y < H; y++) {
            var vicino = !soloLontane && y >= s.vicini[x];
            if (y === s.colli[x] || (vicino && y === s.vicini[x])) put(x, y, 0.65 * luce, C + (d ? 8 : vicino ? 12 : 11), A);
            else put(x, y, (hash2(x, y) < 0.5 ? 0.42 : 0.3) * luce * (soloLontane ? 0.8 : 1), C + (vicino ? 12 : 11), A);
          }
        }
      };
      if (amb === 'colline') { colline(false); return; }
      if (amb === 'montagna') {
        var neve = H * 0.53, rosa = rosso > 0.55 && a < 1.5, colNeve = rosa ? 5 : oro > 0.4 ? 7 : 13;
        for (x = 0; x < W; x++) {
          var cima = s.colli[x], spessa = Math.max(0, (neve - cima) * 0.7);
          for (y = cima; y < s.vicini[x]; y++) {
            // la neve sulle cime (all'alba e al tramonto rosa o dorata), sotto la roccia
            if (y < cima + spessa && hash2(x, y) < 0.9 - 0.4 * (y - cima) / Math.max(1, spessa)) put(x, y, (y === cima ? 0.7 : 0.55) * (0.4 + 0.6 * luce), C + colNeve, A);
            else put(x, y, (y === cima ? 0.62 : hash2(x, y) < 0.35 ? 0.5 : 0.4) * luce, C + (y === cima && dorata(x) ? 8 : 11), A);
          }
          for (y = s.vicini[x]; y < H; y++) put(x, y, (y === s.vicini[x] ? 0.55 : hash2(x, y) < 0.3 ? 0.4 : 0.32) * luce, C + 12, A);
        }
        // i pini sul crinale davanti
        for (k = 0; k < s.alberi.length; k += 3) {
          var px = s.alberi[k], base = s.alberi[k + 1], alto = s.alberi[k + 2];
          for (var r = 0; r < alto; r++) {
            var mezzo = Math.floor((alto - r) / 2.2);
            for (x = px - mezzo; x <= px + mezzo; x++) put(x, base - 1 - r, (r === alto - 1 ? 0.62 : 0.52) * luce, C + 12, A);
          }
        }
        // la nebbia nelle valli all'alba (meno al tramonto), che si sposta piano
        var nebbia = a > -8 && a < 7 ? clamp(1 - Math.abs(a) / 7, 0, 1) * (mattina ? 1 : 0.5) : 0;
        if (nebbia > 0.05) {
          for (x = 0; x < W; x++) {
            for (y = s.vicini[x] - 4; y <= s.vicini[x] + 1; y++) {
              if (rumore((x + t * 0.7) * 0.12, y * 0.6) > 0.62 - 0.12 * nebbia) put(x, y, 0.3, C + 13, A * 0.45 * nebbia, true);
            }
          }
        }
        return;
      }
      if (amb === 'pianura') {
        for (x = 0; x < W; x++) {
          var d2 = dorata(x);
          // lontano la foschia di giorno, vicino i campi a strisce che si allargano
          for (y = s.colli[x]; y < s.vicini[x]; y++) {
            if (y === s.colli[x]) { put(x, y, 0.55 * luce, C + (d2 ? 8 : 11), A); continue; }
            var foschia = (1 - notte) * 0.45 * (1 - (y - s.colli[x]) / Math.max(1, s.vicini[x] - s.colli[x]));
            put(x, y, 0.32 * luce, C + (hash2(x, y) < foschia ? 3 : 11), A);
          }
          for (y = s.vicini[x]; y < H; y++) {
            var striscia = Math.floor(Math.sqrt(y - s.vicini[x] + 1) * 2.2) % 2;
            put(x, y, (hash2(x * 3, y) < 0.25 ? 0.46 : 0.38) * luce, C + (striscia ? 12 : 11), A);
          }
        }
        // gli alberi sull'orizzonte
        for (k = 0; k < s.alberi.length; k += 3) {
          var ax = s.alberi[k], ay = s.alberi[k + 1], ar = s.alberi[k + 2];
          for (y = ay - ar * 2; y < ay; y++) {
            for (x = ax - ar; x <= ax + ar; x++) put(x, y, 0.5 * luce, C + 12, A);
          }
        }
        return;
      }
      if (amb === 'deserto') {
        // le dune: il lato verso il sole chiaro, l'altro in ombra (contrasto forte), dalla forma
        // continua delle dune (con le righe già arrotondate a celle verrebbero strisce); le increspature
        var duna = function (riga, rigaF, y0, y1, x) {
          var pendio = rigaF[Math.min(W - 1, x + 1)] - rigaF[Math.max(0, x - 1)]; // < 0: sale verso destra
          var luceSole = (mattina ? -pendio : pendio) * (a > -2 ? 1 : 0);
          for (var y = y0; y < y1; y++) {
            // la luce e l'ombra della cresta, che sfumano scendendo verso la sabbia di sotto
            var peso = Math.exp(-(y - riga[x]) / 4), l2 = luceSole * peso;
            var onda = (y + Math.floor(x * 0.35)) % 3 === 0 ? 0.05 : 0;
            if (y === riga[x]) put(x, y, 0.62 * luce, C + (dorata(x) ? 8 : luceSole > -0.04 ? 11 : 12), A);
            else put(x, y, (0.36 + clamp(l2 * 0.9, -0.14, 0.16) + onda) * luce, C + (l2 > -0.05 ? 11 : 12), A);
          }
        };
        for (x = 0; x < W; x++) { duna(s.colli, s.colliF, s.colli[x], s.vicini[x], x); duna(s.vicini, s.viciniF, s.vicini[x], H, x); }
        // i cactus
        for (k = 0; k < s.alberi.length; k += 3) {
          var cx = s.alberi[k], cb = s.alberi[k + 1], ch = s.alberi[k + 2];
          for (y = cb - ch; y < cb; y++) { put(cx, y, 0.75 * luce, C + 12, A, true); put(cx + 1, y, 0.7 * luce, C + 12, A, true); }
          for (var b2 = 0; b2 < 2; b2++) {
            var lato2 = b2 ? 2 : -1, braccio = cb - Math.round(ch * (b2 ? 0.55 : 0.45));
            put(cx + lato2, braccio, 0.75 * luce, C + 12, A, true);
            for (y = braccio - 2; y <= braccio; y++) put(cx + lato2 + (b2 ? 1 : -1), y, 0.75 * luce, C + 12, A, true);
          }
        }
        return;
      }
      if (amb === 'mare') {
        var ps = this.dove(w, s, S.ora, a), L = s.luna, oraLuna = (S.ora - L.eta / 29.530588 * 24 + 48) % 24;
        var altLuna = S.altDi(oraLuna), pl = a < -2 && altLuna > 0 && L.luce > 0.2 ? this.dove(w, s, oraLuna, altLuna) : null;
        var colRiflesso = rosso > 0.6 ? 4 : oro > 0.3 ? 8 : 7;
        for (x = 0; x < W; x++) {
          var riva = s.vicini[x];
          for (y = s.colli[x]; y < riva; y++) {
            var p = (y - s.colli[x]) / Math.max(1, riva - s.colli[x]); // 0 all'orizzonte, 1 alla riva
            if (y === s.colli[x]) { put(x, y, 0.5 * luce, C + (dorata(x) ? 8 : 11), A); continue; }
            // il riflesso del sole (o della luna): una striscia che si allarga verso di noi e luccica
            var largo = 1 + p * 5, luccica = hash2(x, y + Math.floor(t * 5)) < 0.5;
            if (a > -1 && Math.abs(x - ps[0]) < largo && luccica) { put(x, y, 0.75, C + colRiflesso, A, true); continue; }
            if (pl && Math.abs(x - pl[0]) < largo * 0.6 && luccica) { put(x, y, 0.7, C + 9, A * L.luce, true); continue; }
            // le onde: creste di schiuma che scorrono, più grandi vicino
            var fase = x * (0.55 - 0.3 * p) + t * (0.7 + p) + rumore(x * 0.08, y * 0.6) * 7;
            if (Math.sin(fase) > 0.94 - 0.1 * p) put(x, y, (0.4 + 0.2 * p) * luce, C + 13, A * (0.5 + 0.4 * p));
            else put(x, y, (0.26 + 0.12 * p + (hash2(x, y) < 0.3 ? 0.06 : 0)) * luce, C + (p < 0.3 ? 11 : 12), A);
          }
          // la schiuma sulla riva, che va e viene, poi la sabbia
          if (Math.sin(t * 1.3 + x * 0.21) > 0.2) put(x, riva - 1, 0.45 * luce, C + 13, A * 0.7);
          for (y = riva; y < H; y++) put(x, y, (hash2(x, y) < 0.4 ? 0.36 : 0.28) * luce, C + 7, A * 0.8);
        }
        return;
      }
      // paese: le colline dietro, poi le case con i tetti, le finestre e i lampioni
      colline(true);
      var buio = a < 4, quota = this.finestreAccese(S.ora);
      for (k = 0; k < s.case.length; k++) {
        var c = s.case[k];
        for (x = c.x0; x <= c.x1; x++) {
          for (y = c.cima; y < H; y++) put(x, y, (x === c.x0 || x === c.x1 ? 0.4 : 0.32) * luce, C + 12, A);
        }
        // il tetto: un trapezio rosso (a punta sul campanile)
        for (var rr = 0; rr < c.tetto; rr++) {
          var rientro = c.torre ? c.tetto - rr : Math.round((c.tetto - 1 - rr) * 1.5);
          for (x = c.x0 - 1 + rientro; x <= c.x1 + 1 - rientro; x++) put(x, c.cima - 1 - rr, 0.45 * luce, C + 6, A);
        }
        for (var f = 0; f < c.finestre.length; f += 3) {
          var accesa = buio && c.finestre[f + 2] < quota;
          if (c.torre) accesa = false;
          put(c.finestre[f], c.finestre[f + 1], accesa ? 0.8 : 0.2 * luce, C + (accesa ? 8 : 15), A, accesa);
        }
      }
      // i lampioni, accesi quando fa buio
      for (k = 0; k < s.lampioni.length; k++) {
        var lx = s.lampioni[k];
        for (y = H - 4; y < H; y++) put(lx, y, 0.35 * luce, C + 14, A);
        if (buio) {
          put(lx, H - 5, 0.9, C + 7, A, true);
          put(lx - 1, H - 1, 0.3, C + 7, A * 0.6); put(lx + 1, H - 1, 0.3, C + 7, A * 0.6);
        }
      }
    },
    init: function (w) {
      var s = {};
      this.terreno(w, s);
      s.posto = this.posto(w);
      s.postoDa = w.postoScelto || null;
      return s;
    },
    tick: function (w, dt, t, s) {
      var d = w.oraCielo ? w.oraCielo() : new Date();
      // un altro posto o un altro ambiente scelti nell'app
      if ((w.postoScelto || null) !== s.postoDa) { s.posto = this.posto(w); s.postoDa = w.postoScelto || null; }
      if ((w.ambiente || '') !== s.ambienteDa) this.terreno(w, s);
      s.sole = this.sole(d, s.posto[0], s.posto[1]);
      s.luna = this.luna(d);
      for (var k = 0; k < s.nuvole.length; k++) {
        var nu = s.nuvole[k];
        nu.x += nu.v * dt * 0.6;
        if (nu.x - nu.l > w.cols) { nu.x = -nu.l; nu.y = w.rows * (0.1 + 0.3 * w.rnd()); }
      }
    },
    // dove sta nello schermo un astro all'ora solare `ora` con altezza `alt`: da sinistra (est,
    // l'alba) a destra (ovest, il tramonto), più in alto quanto più è alto
    dove: function (w, s, ora, alt) {
      var S = s.sole, giorno = Math.max(0.5, S.tramonto - S.alba);
      var x = w.cols * (0.08 + 0.84 * (ora - S.alba) / giorno);
      var cielo = s.colli[clamp(Math.round(x), 0, w.cols - 1)] || w.rows * 0.7;
      var y = cielo - 2 - (alt / Math.max(12, S.max)) * cielo * 0.85;
      return [x, y];
    },
    disegna: function (w, t, A, s) {
      if (!s.sole) this.tick(w, 0, t, s);
      var C = this.c0, W = w.cols, H = w.rows, S = s.sole, a = S.alt, x, y, k;
      var mattina = S.ora < 12, b = w.clock ? w.clock.box : null;
      // Dietro l'ora e la data niente, e intorno sfuma: si leggono anche con il sole, la luna,
      // l'arco o una nuvola che ci passano dietro, sul rosso del tramonto e sull'orizzonte
      // (orologio in basso). Le lettere della data stanno sopra le caselle: con un carattere
      // del cielo sotto non si leggevano. Vale per tutto quello che si disegna qui.
      var put = function (x, y, v, c, a, sopra) {
        if (b) {
          var d = Math.max(Math.max(b.x0 - x, 0, x - b.x1) / 2, b.y0 - y, y - b.y1, 0);
          if (d === 0) return;
          if (d < 2) { v *= 0.15 + 0.425 * d; sopra = false; }
        }
        w.put(x, y, v, c, a, sopra);
      };
      // il cielo: notte (sotto -12°), ora blu (-12..-4), alba o tramonto (-4..6), giorno
      var notte = clamp((-a - 4) / 8, 0, 1), giorno = clamp((a - 2) / 10, 0, 1), rosso = clamp(1 - Math.abs(a) / 9, 0, 1);
      // l'ora d'oro: il sole tra poco sotto l'orizzonte e 8° sopra, al massimo a 3°
      var oro = a > -1 ? clamp(1 - Math.abs(a - 3) / 5, 0, 1) : 0;
      for (x = 0; x < W; x++) {
        var orizzonte = s.colli[x], lato = mattina ? 1 - x / W : x / W; // il bagliore dalla parte del sole
        for (y = 0; y < orizzonte; y++) {
          var h = y / orizzonte, col, v;
          // di giorno da blu ad azzurro verso l'orizzonte, mescolati a caso nel mezzo
          if (giorno > 0.5) { col = h + 0.3 * (hash2(x, y) - 0.5) > 0.55 ? 3 : 2; v = 0.32 + 0.3 * h; }
          else if (notte > 0.6) { col = 0; v = 0.06 + 0.06 * h; }
          else {
            // crepuscolo: in alto blu, vicino all'orizzonte i colori dell'alba o del tramonto
            var caldo = rosso * h * h * (0.4 + 0.6 * lato);
            if (oro > 0.35) {
              // ora d'oro: vicino all'orizzonte arancio e oro, più su giallo chiaro, poi azzurro
              col = caldo > 0.4 ? (h > 0.95 ? 4 : 8) : caldo > 0.2 ? (h > 0.45 ? 7 : 3) : h > 0.4 ? 3 : 2;
              v = 0.14 + 0.3 * caldo + 0.14 * h + 0.06 * oro;
            } else {
              col = caldo > 0.45 ? (h > 0.92 ? 6 : 4) : caldo > 0.25 ? 5 : h > 0.5 && notte < 0.3 ? 2 : 1;
              v = 0.1 + 0.3 * caldo + 0.12 * (1 - notte) * h;
            }
          }
          put(x, y, v, C + col, A);
        }
      }
      // le stelle, quando è buio
      if (notte > 0) {
        for (k = 0; k < s.stelle.length; k += 4) {
          var sx = s.stelle[k], sy = s.stelle[k + 1];
          if (sy >= s.colli[sx] - 1) continue;
          var l = 0.5 + 0.5 * Math.sin(t * s.stelle[k + 3] + s.stelle[k + 2]);
          put(sx, sy, l > 0.7 ? 0.5 : 0.25, C + 10, A * notte * (l > 0.7 ? 0.9 : 0.5));
        }
      }
      // l'arco del sole di oggi, puntinato (il "circolo" del giorno)
      if (S.tramonto - S.alba > 0.5) {
        for (var ora = S.alba; ora <= S.tramonto; ora += (S.tramonto - S.alba) / 60) {
          var p = this.dove(w, s, ora, S.altDi(ora));
          if (hash2(Math.round(p[0]), 3) < 0.7) put(Math.round(p[0]), Math.round(p[1]), 0.45, C + 14, A * (0.8 - 0.4 * notte), true);
        }
      }
      // il sole: un disco con la corona, anche mezzo dietro le colline
      if (a > -1.5) {
        var ps = this.dove(w, s, S.ora, a), rs = 2.2 + rosso * 0.8;
        for (y = Math.floor(ps[1] - rs - 2); y <= ps[1] + rs + 2; y++) {
          for (x = Math.floor(ps[0] - rs * 2 - 3); x <= ps[0] + rs * 2 + 3; x++) {
            var dx = (x + 0.5 - ps[0]) / 2, dy = y + 0.5 - ps[1], dd = Math.sqrt(dx * dx + dy * dy);
            if (y >= (s.colli[clamp(x, 0, W - 1)] || H)) continue;
            if (dd < rs) put(x, y, 0.95, C + (rosso > 0.5 ? 8 : 7), A, true);
            else if (dd < rs + 1.6) put(x, y, 0.45, C + (rosso > 0.4 ? 4 : 8), A * (1 - (dd - rs) / 1.6));
          }
        }
      }
      // la luna, quando il sole è basso: dalla parte opposta del cielo, con la sua fase
      var L = s.luna, oraLuna = (S.ora - L.eta / 29.530588 * 24 + 48) % 24;
      var altLuna = S.altDi(oraLuna);
      // Quasi nuova (meno del 3% illuminata) non si vede, come nel cielo vero; la parte in ombra
      // solo al buio: con il cielo chiaro era un disco scuro accanto al sole
      if (a < 4 && altLuna > 0 && L.luce > 0.03) {
        // (stessa declinazione del sole, semplificando: sta sopra l'orizzonte tra alba e tramonto)
        var pl = this.dove(w, s, oraLuna, altLuna), rl = 2.2;
        // la parte illuminata: crescente da destra, calante da sinistra (emisfero nord)
        var crescente = L.eta < 14.77, k2 = Math.cos(TAU * L.eta / 29.530588);
        for (y = Math.floor(pl[1] - rl); y <= pl[1] + rl; y++) {
          for (x = Math.floor(pl[0] - rl * 2); x <= pl[0] + rl * 2; x++) {
            var mx = (x + 0.5 - pl[0]) / 2 / rl, my = (y + 0.5 - pl[1]) / rl;
            if (mx * mx + my * my > 1) continue;
            var bordo = Math.sqrt(Math.max(0, 1 - my * my)), dentro = crescente ? mx > k2 * bordo : mx < -k2 * bordo;
            if (!dentro && notte < 0.05) continue;
            put(x, y, dentro ? 0.85 : 0.12, C + (dentro ? 9 : 15), A * (dentro ? 1 : 0.5 * notte), true);
          }
        }
      }
      // le nuvole, di giorno e al crepuscolo (rosa al tramonto)
      if (notte < 0.8) {
        for (k = 0; k < s.nuvole.length; k++) {
          var nu = s.nuvole[k];
          for (x = Math.floor(nu.x - nu.l); x < nu.x + nu.l; x++) {
            var f = 1 - Math.abs(x - nu.x) / nu.l, spess = Math.round(f * 2.2 * (0.6 + 0.4 * rumore(x * 0.3, k)));
            for (y = Math.floor(nu.y) - spess; y <= nu.y; y++) {
              put(x, y, 0.3 + 0.25 * f, C + (oro > 0.5 ? 7 : rosso > 0.5 ? 5 : 13), A * (1 - notte) * (0.5 + 0.4 * f));
            }
          }
        }
      }
      // il terreno dell'ambiente: di notte quasi nero
      this.disegnaTerra(w, s, put, C, A, t, 0.3 + 0.7 * (1 - notte), notte, oro, rosso, mattina);
    }
  });
  // ==== fine giorno ====


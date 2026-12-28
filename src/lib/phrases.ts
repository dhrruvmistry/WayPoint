/** Eight useful phrases by language: hello, thank you, please, excuse me, how much is it, where is the toilet, the bill please, help. */
export const MEANINGS = ["Hello", "Thank you", "Please", "Excuse me", "How much is it?", "Where is the toilet?", "The bill, please", "Help!"];
type Language = { name: string; voice: string; say: string[]; sound?: string[] };

export const LANGUAGES: Record<string, Language> = {
  es: { name: "Spanish", voice: "es-ES", say: ["Hola", "Gracias", "Por favor", "Perdón", "¿Cuánto cuesta?", "¿Dónde está el baño?", "La cuenta, por favor", "¡Ayuda!"] },
  pt: { name: "Portuguese", voice: "pt-PT", say: ["Olá", "Obrigado (or obrigada, if you are a woman)", "Por favor", "Com licença", "Quanto custa?", "Onde fica a casa de banho?", "A conta, por favor", "Socorro!"] },
  br: { name: "Portuguese", voice: "pt-BR", say: ["Oi", "Obrigado (or obrigada, if you are a woman)", "Por favor", "Com licença", "Quanto custa?", "Onde fica o banheiro?", "A conta, por favor", "Socorro!"] },
  fr: { name: "French", voice: "fr-FR", say: ["Bonjour", "Merci", "S'il vous plaît", "Excusez-moi", "C'est combien ?", "Où sont les toilettes ?", "L'addition, s'il vous plaît", "Au secours !"] },
  it: { name: "Italian", voice: "it-IT", say: ["Ciao", "Grazie", "Per favore", "Mi scusi", "Quanto costa?", "Dov'è il bagno?", "Il conto, per favore", "Aiuto!"] },
  de: { name: "German", voice: "de-DE", say: ["Hallo", "Danke", "Bitte", "Entschuldigung", "Was kostet das?", "Wo ist die Toilette?", "Die Rechnung, bitte", "Hilfe!"] },
  nl: { name: "Dutch", voice: "nl-NL", say: ["Hallo", "Dank u wel", "Alstublieft", "Pardon", "Hoeveel kost het?", "Waar is het toilet?", "De rekening, alstublieft", "Help!"] },
  sv: { name: "Swedish", voice: "sv-SE", say: ["Hej", "Tack", "Snälla", "Ursäkta", "Vad kostar det?", "Var är toaletten?", "Notan, tack", "Hjälp!"] },
  nb: { name: "Norwegian", voice: "nb-NO", say: ["Hei", "Takk", "Vær så snill", "Unnskyld", "Hva koster det?", "Hvor er toalettet?", "Regningen, takk", "Hjelp!"] },
  da: { name: "Danish", voice: "da-DK", say: ["Hej", "Tak", "Vær så venlig", "Undskyld", "Hvad koster det?", "Hvor er toilettet?", "Regningen, tak", "Hjælp!"] },
  is: { name: "Icelandic", voice: "is-IS", say: ["Halló", "Takk", "Vinsamlegast", "Afsakið", "Hvað kostar þetta?", "Hvar er klósettið?", "Reikninginn, takk", "Hjálp!"] },
  fi: { name: "Finnish", voice: "fi-FI", say: ["Hei", "Kiitos", "Ole hyvä", "Anteeksi", "Paljonko se maksaa?", "Missä on vessa?", "Lasku, kiitos", "Apua!"] },
  pl: { name: "Polish", voice: "pl-PL", say: ["Dzień dobry", "Dziękuję", "Proszę", "Przepraszam", "Ile to kosztuje?", "Gdzie jest toaleta?", "Poproszę rachunek", "Pomocy!"] },
  cs: { name: "Czech", voice: "cs-CZ", say: ["Dobrý den", "Děkuji", "Prosím", "Promiňte", "Kolik to stojí?", "Kde je toaleta?", "Účet, prosím", "Pomoc!"] },
  hu: { name: "Hungarian", voice: "hu-HU", say: ["Jó napot", "Köszönöm", "Kérem", "Elnézést", "Mennyibe kerül?", "Hol van a mosdó?", "A számlát, kérem", "Segítség!"] },
  hr: { name: "Croatian", voice: "hr-HR", say: ["Bok", "Hvala", "Molim", "Oprostite", "Koliko košta?", "Gdje je WC?", "Račun, molim", "Upomoć!"] },
  tr: { name: "Turkish", voice: "tr-TR", say: ["Merhaba", "Teşekkür ederim", "Lütfen", "Affedersiniz", "Ne kadar?", "Tuvalet nerede?", "Hesap, lütfen", "İmdat!"] },
  el: { name: "Greek", voice: "el-GR", say: ["Γεια σας", "Ευχαριστώ", "Παρακαλώ", "Συγγνώμη", "Πόσο κάνει;", "Πού είναι η τουαλέτα;", "Τον λογαριασμό, παρακαλώ", "Βοήθεια!"], sound: ["YAH-sas", "ef-ha-ri-STOH", "pa-ra-ka-LOH", "sig-NOH-mi", "POH-so KAH-ni", "poo EE-neh ee tua-LEH-ta", "ton lo-ga-ria-SMOH, pa-ra-ka-LOH", "vo-EE-thia"] },
  ja: { name: "Japanese", voice: "ja-JP", say: ["こんにちは", "ありがとうございます", "お願いします", "すみません", "いくらですか", "トイレはどこですか", "お会計お願いします", "助けて！"], sound: ["konnichiwa", "arigatō gozaimasu", "onegai shimasu", "sumimasen", "ikura desu ka", "toire wa doko desu ka", "okaikei onegai shimasu", "tasukete"] },
  zh: { name: "Mandarin", voice: "zh-CN", say: ["你好", "谢谢", "请", "不好意思", "多少钱？", "洗手间在哪里？", "请买单", "救命！"], sound: ["nǐ hǎo", "xièxie", "qǐng", "bù hǎoyìsi", "duōshao qián", "xǐshǒujiān zài nǎlǐ", "qǐng mǎidān", "jiùmìng"] },
  ko: { name: "Korean", voice: "ko-KR", say: ["안녕하세요", "감사합니다", "부탁합니다", "저기요", "얼마예요?", "화장실이 어디예요?", "계산해 주세요", "도와주세요!"], sound: ["annyeonghaseyo", "gamsahamnida", "butakamnida", "jeogiyo", "eolmayeyo", "hwajangsiri eodiyeyo", "gyesanhae juseyo", "dowajuseyo"] },
  th: { name: "Thai", voice: "th-TH", say: ["สวัสดี", "ขอบคุณ", "กรุณา", "ขอโทษ", "เท่าไหร่", "ห้องน้ำอยู่ที่ไหน", "เช็คบิลด้วย", "ช่วยด้วย"], sound: ["sawatdee", "khop khun", "karuna", "kho thot", "thao rai", "hong nam yu thi nai", "chek bin duai", "chuai duai"] },
  vi: { name: "Vietnamese", voice: "vi-VN", say: ["Xin chào", "Cảm ơn", "Làm ơn", "Xin lỗi", "Bao nhiêu tiền?", "Nhà vệ sinh ở đâu?", "Tính tiền", "Cứu tôi với!"] },
  id: { name: "Indonesian", voice: "id-ID", say: ["Halo", "Terima kasih", "Tolong", "Permisi", "Berapa harganya?", "Di mana toilet?", "Minta bonnya", "Tolong!"] },
  ms: { name: "Malay", voice: "ms-MY", say: ["Helo", "Terima kasih", "Tolong", "Maafkan saya", "Berapa harganya?", "Di mana tandas?", "Minta bil", "Tolong!"] },
  hi: { name: "Hindi", voice: "hi-IN", say: ["नमस्ते", "धन्यवाद", "कृपया", "सुनिए", "यह कितने का है?", "शौचालय कहाँ है?", "बिल दे दीजिए", "मदद कीजिए!"], sound: ["namaste", "dhanyavaad", "kripya", "suniye", "yah kitne ka hai", "shauchalay kahan hai", "bill de dijiye", "madad kijiye"] },
  ar: { name: "Arabic", voice: "ar-SA", say: ["مرحبا", "شكرا", "من فضلك", "عفوا", "بكم هذا؟", "أين الحمام؟", "الحساب من فضلك", "النجدة!"], sound: ["marhaba", "shukran", "min fadlak", "afwan", "bikam hatha", "ayna al-hammam", "al-hisab min fadlak", "an-najda"] },
  sw: { name: "Swahili", voice: "sw-KE", say: ["Habari", "Asante", "Tafadhali", "Samahani", "Ni bei gani?", "Choo kiko wapi?", "Naomba bili", "Msaada!"] },
};
const SPOKEN: Record<string, string> = {
  es: "ES MX AR CL PE CO BO UY EC PA CR GT CU DO VE PY NI HN SV", pt: "PT MZ AO CV", br: "BR", fr: "FR BE MC SN CI PF CD CM", it: "IT SM VA", de: "DE AT CH LI", nl: "NL SR", sv: "SE", nb: "NO", da: "DK", is: "IS",
  fi: "FI", pl: "PL", cs: "CZ", hu: "HU", hr: "HR BA ME RS", tr: "TR", el: "GR CY", ja: "JP", zh: "CN TW", ko: "KR KP", th: "TH", vi: "VN", id: "ID", ms: "MY BN", hi: "IN",
  ar: "AE QA OM SA JO EG MA TN KW BH LB IQ DZ LY SY YE", sw: "KE TZ",
};
export const languageOf = (iso: string) => Object.entries(SPOKEN).find(([, list]) => list.split(" ").includes(iso))?.[0] ?? null;

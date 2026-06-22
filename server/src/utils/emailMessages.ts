import type { SupportedLocale } from './locale';

/**
 * Localized copy for transactional emails (verification + password reset). One
 * entry per supported locale; `emailMessages()` falls back to English for any
 * gap. `expiresIn` carries a `{min}` placeholder the mailer fills in. Keep these
 * dash-free (no em/en dashes) to match the app's text rules.
 */
export interface EmailMessages {
  verify: { subject: string; heading: string; intro: string; ignore: string };
  reset: { subject: string; heading: string; intro: string; ignore: string };
  /** "...{min} minutes." A single plural form is fine for both 15 and 30. */
  expiresIn: string;
  cta: string;
  footerWhy: string;
  footerAutomated: string;
  textAutomated: string;
  signOff: string;
  tagline: string;
}

const MESSAGES: Record<SupportedLocale, EmailMessages> = {
  en: {
    verify: {
      subject: 'Confirm your Peto email',
      heading: 'Confirm your email',
      intro: 'Use the code below to confirm your email address and finish setting up your Peto account.',
      ignore: "If you didn't create a Peto account, you can safely ignore this email.",
    },
    reset: {
      subject: 'Your Peto password reset code',
      heading: 'Reset your password',
      intro: 'Use the code below to reset your Peto password. If you recognize this activity, no further action is needed for the code itself.',
      ignore: "If you didn't request a password reset, you can safely ignore this email, your account is still secure.",
    },
    expiresIn: 'This code expires in {min} minutes.',
    cta: 'Open Peto',
    footerWhy: 'You received this email because this address was used to sign up or sign in to Peto.',
    footerAutomated: 'This is an automated message, please do not reply.',
    textAutomated: 'This is an automated message from Peto. Please do not reply.',
    signOff: 'The Peto team',
    tagline: "Your pet's records, always with you.",
  },
  es: {
    verify: {
      subject: 'Confirma tu correo de Peto',
      heading: 'Confirma tu correo electrónico',
      intro: 'Usa el siguiente código para confirmar tu dirección de correo y terminar de configurar tu cuenta de Peto.',
      ignore: 'Si no creaste una cuenta de Peto, puedes ignorar este correo de forma segura.',
    },
    reset: {
      subject: 'Tu código para restablecer la contraseña de Peto',
      heading: 'Restablece tu contraseña',
      intro: 'Usa el siguiente código para restablecer tu contraseña de Peto. Si reconoces esta actividad, no necesitas hacer nada más con el código.',
      ignore: 'Si no solicitaste restablecer la contraseña, puedes ignorar este correo, tu cuenta sigue protegida.',
    },
    expiresIn: 'Este código caduca en {min} minutos.',
    cta: 'Abrir Peto',
    footerWhy: 'Recibiste este correo porque esta dirección se usó para registrarse o iniciar sesión en Peto.',
    footerAutomated: 'Este es un mensaje automático, por favor no respondas.',
    textAutomated: 'Este es un mensaje automático de Peto. Por favor, no respondas.',
    signOff: 'El equipo de Peto',
    tagline: 'El historial de tu mascota, siempre contigo.',
  },
  fr: {
    verify: {
      subject: 'Confirmez votre e-mail Peto',
      heading: 'Confirmez votre e-mail',
      intro: 'Utilisez le code ci-dessous pour confirmer votre adresse e-mail et finaliser la configuration de votre compte Peto.',
      ignore: "Si vous n'avez pas créé de compte Peto, vous pouvez ignorer cet e-mail en toute sécurité.",
    },
    reset: {
      subject: 'Votre code de réinitialisation de mot de passe Peto',
      heading: 'Réinitialisez votre mot de passe',
      intro: "Utilisez le code ci-dessous pour réinitialiser votre mot de passe Peto. Si vous reconnaissez cette activité, aucune autre action n'est nécessaire pour le code.",
      ignore: "Si vous n'avez pas demandé de réinitialisation, vous pouvez ignorer cet e-mail, votre compte reste protégé.",
    },
    expiresIn: 'Ce code expire dans {min} minutes.',
    cta: 'Ouvrir Peto',
    footerWhy: 'Vous recevez cet e-mail car cette adresse a été utilisée pour vous inscrire ou vous connecter à Peto.',
    footerAutomated: 'Ceci est un message automatique, merci de ne pas répondre.',
    textAutomated: 'Ceci est un message automatique de Peto. Merci de ne pas répondre.',
    signOff: "L'équipe Peto",
    tagline: 'Le carnet de santé de votre animal, toujours avec vous.',
  },
  de: {
    verify: {
      subject: 'Bestätige deine Peto-E-Mail',
      heading: 'Bestätige deine E-Mail',
      intro: 'Verwende den folgenden Code, um deine E-Mail-Adresse zu bestätigen und die Einrichtung deines Peto-Kontos abzuschließen.',
      ignore: 'Wenn du kein Peto-Konto erstellt hast, kannst du diese E-Mail einfach ignorieren.',
    },
    reset: {
      subject: 'Dein Code zum Zurücksetzen des Peto-Passworts',
      heading: 'Setze dein Passwort zurück',
      intro: 'Verwende den folgenden Code, um dein Peto-Passwort zurückzusetzen. Wenn du diese Aktivität erkennst, ist für den Code nichts weiter zu tun.',
      ignore: 'Wenn du kein Zurücksetzen angefordert hast, kannst du diese E-Mail ignorieren, dein Konto bleibt sicher.',
    },
    expiresIn: 'Dieser Code läuft in {min} Minuten ab.',
    cta: 'Peto öffnen',
    footerWhy: 'Du erhältst diese E-Mail, weil diese Adresse zur Registrierung oder Anmeldung bei Peto verwendet wurde.',
    footerAutomated: 'Dies ist eine automatische Nachricht, bitte antworte nicht.',
    textAutomated: 'Dies ist eine automatische Nachricht von Peto. Bitte antworte nicht.',
    signOff: 'Dein Peto-Team',
    tagline: 'Die Daten deines Haustiers, immer dabei.',
  },
  sq: {
    verify: {
      subject: 'Konfirmo email-in tënd në Peto',
      heading: 'Konfirmo email-in tënd',
      intro: 'Përdor kodin më poshtë për të konfirmuar adresën tënde të email-it dhe për të përfunduar konfigurimin e llogarisë sate në Peto.',
      ignore: 'Nëse nuk ke krijuar një llogari në Peto, mund ta shpërfillësh këtë email pa problem.',
    },
    reset: {
      subject: 'Kodi yt për rivendosjen e fjalëkalimit në Peto',
      heading: 'Rivendos fjalëkalimin tënd',
      intro: 'Përdor kodin më poshtë për të rivendosur fjalëkalimin tënd në Peto. Nëse e njeh këtë veprim, nuk nevojitet asgjë më tej për kodin.',
      ignore: 'Nëse nuk ke kërkuar rivendosje fjalëkalimi, mund ta shpërfillësh këtë email, llogaria jote mbetet e sigurt.',
    },
    expiresIn: 'Ky kod skadon për {min} minuta.',
    cta: 'Hap Peto',
    footerWhy: "E ke marrë këtë email sepse kjo adresë u përdor për t'u regjistruar ose për të hyrë në Peto.",
    footerAutomated: 'Ky është një mesazh automatik, të lutemi mos u përgjigj.',
    textAutomated: 'Ky është një mesazh automatik nga Peto. Të lutemi mos u përgjigj.',
    signOff: 'Ekipi i Peto',
    tagline: 'Të dhënat e kafshës sate, gjithmonë me ty.',
  },
  it: {
    verify: {
      subject: 'Conferma la tua email Peto',
      heading: 'Conferma la tua email',
      intro: 'Usa il codice qui sotto per confermare il tuo indirizzo email e completare la configurazione del tuo account Peto.',
      ignore: 'Se non hai creato un account Peto, puoi ignorare questa email in tutta sicurezza.',
    },
    reset: {
      subject: 'Il tuo codice per reimpostare la password di Peto',
      heading: 'Reimposta la tua password',
      intro: 'Usa il codice qui sotto per reimpostare la tua password di Peto. Se riconosci questa attività, non occorre fare altro con il codice.',
      ignore: 'Se non hai richiesto la reimpostazione, puoi ignorare questa email, il tuo account resta sicuro.',
    },
    expiresIn: 'Questo codice scade tra {min} minuti.',
    cta: 'Apri Peto',
    footerWhy: 'Hai ricevuto questa email perché questo indirizzo è stato usato per registrarti o accedere a Peto.',
    footerAutomated: 'Questo è un messaggio automatico, ti preghiamo di non rispondere.',
    textAutomated: 'Questo è un messaggio automatico di Peto. Ti preghiamo di non rispondere.',
    signOff: 'Il team di Peto',
    tagline: 'I dati del tuo animale, sempre con te.',
  },
  tr: {
    verify: {
      subject: 'Peto e-postanı doğrula',
      heading: 'E-postanı doğrula',
      intro: 'E-posta adresini doğrulamak ve Peto hesabını kurmayı tamamlamak için aşağıdaki kodu kullan.',
      ignore: 'Bir Peto hesabı oluşturmadıysan bu e-postayı güvenle yok sayabilirsin.',
    },
    reset: {
      subject: 'Peto şifre sıfırlama kodun',
      heading: 'Şifreni sıfırla',
      intro: 'Peto şifreni sıfırlamak için aşağıdaki kodu kullan. Bu işlemi sen yaptıysan kodla ilgili başka bir şey yapmana gerek yok.',
      ignore: 'Şifre sıfırlama talebinde bulunmadıysan bu e-postayı yok sayabilirsin, hesabın güvende kalır.',
    },
    expiresIn: 'Bu kodun süresi {min} dakika içinde dolar.',
    cta: "Peto'yu aç",
    footerWhy: "Bu e-postayı, bu adres Peto'ya kaydolmak veya giriş yapmak için kullanıldığından alıyorsun.",
    footerAutomated: 'Bu otomatik bir mesajdır, lütfen yanıtlama.',
    textAutomated: "Bu, Peto'dan otomatik bir mesajdır. Lütfen yanıtlama.",
    signOff: 'Peto ekibi',
    tagline: 'Evcil hayvanının kayıtları, her zaman yanında.',
  },
  pl: {
    verify: {
      subject: 'Potwierdź swój e-mail w Peto',
      heading: 'Potwierdź swój e-mail',
      intro: 'Użyj poniższego kodu, aby potwierdzić swój adres e-mail i dokończyć konfigurację konta Peto.',
      ignore: 'Jeśli nie zakładałeś konta w Peto, możesz zignorować tę wiadomość.',
    },
    reset: {
      subject: 'Twój kod resetowania hasła w Peto',
      heading: 'Zresetuj swoje hasło',
      intro: 'Użyj poniższego kodu, aby zresetować hasło w Peto. Jeśli rozpoznajesz tę aktywność, nie musisz robić nic więcej z kodem.',
      ignore: 'Jeśli nie prosiłeś o reset hasła, możesz zignorować tę wiadomość, Twoje konto pozostaje bezpieczne.',
    },
    expiresIn: 'Ten kod wygasa za {min} minut.',
    cta: 'Otwórz Peto',
    footerWhy: 'Otrzymujesz tę wiadomość, ponieważ ten adres został użyty do rejestracji lub logowania w Peto.',
    footerAutomated: 'To jest wiadomość automatyczna, prosimy nie odpowiadać.',
    textAutomated: 'To jest automatyczna wiadomość od Peto. Prosimy nie odpowiadać.',
    signOff: 'Zespół Peto',
    tagline: 'Dane Twojego pupila, zawsze przy Tobie.',
  },
  hr: {
    verify: {
      subject: 'Potvrdi svoju Peto e-poštu',
      heading: 'Potvrdi svoju e-poštu',
      intro: 'Upotrijebi donji kôd da potvrdiš svoju adresu e-pošte i dovršiš postavljanje svog Peto računa.',
      ignore: 'Ako nisi izradio Peto račun, slobodno zanemari ovu poruku.',
    },
    reset: {
      subject: 'Tvoj kôd za promjenu lozinke za Peto',
      heading: 'Promijeni svoju lozinku',
      intro: 'Upotrijebi donji kôd da promijeniš svoju Peto lozinku. Ako prepoznaješ ovu aktivnost, s kôdom ne moraš učiniti ništa više.',
      ignore: 'Ako nisi zatražio promjenu lozinke, slobodno zanemari ovu poruku, tvoj račun ostaje siguran.',
    },
    expiresIn: 'Ovaj kôd istječe za {min} minuta.',
    cta: 'Otvori Peto',
    footerWhy: 'Primaš ovu poruku jer je ova adresa korištena za registraciju ili prijavu u Peto.',
    footerAutomated: 'Ovo je automatska poruka, molimo ne odgovaraj.',
    textAutomated: 'Ovo je automatska poruka od Peto. Molimo ne odgovaraj.',
    signOff: 'Peto tim',
    tagline: 'Podaci o tvom ljubimcu, uvijek uz tebe.',
  },
  el: {
    verify: {
      subject: 'Επιβεβαίωσε το email σου στο Peto',
      heading: 'Επιβεβαίωσε το email σου',
      intro: 'Χρησιμοποίησε τον παρακάτω κωδικό για να επιβεβαιώσεις τη διεύθυνση email σου και να ολοκληρώσεις τη ρύθμιση του λογαριασμού σου στο Peto.',
      ignore: 'Αν δεν δημιούργησες λογαριασμό στο Peto, μπορείς να αγνοήσεις αυτό το email με ασφάλεια.',
    },
    reset: {
      subject: 'Ο κωδικός επαναφοράς κωδικού πρόσβασης για το Peto',
      heading: 'Επαναφορά κωδικού πρόσβασης',
      intro: 'Χρησιμοποίησε τον παρακάτω κωδικό για να επαναφέρεις τον κωδικό πρόσβασής σου στο Peto. Αν αναγνωρίζεις αυτή την ενέργεια, δεν χρειάζεται κάτι άλλο για τον κωδικό.',
      ignore: 'Αν δεν ζήτησες επαναφορά κωδικού, μπορείς να αγνοήσεις αυτό το email, ο λογαριασμός σου παραμένει ασφαλής.',
    },
    expiresIn: 'Αυτός ο κωδικός λήγει σε {min} λεπτά.',
    cta: 'Άνοιγμα Peto',
    footerWhy: 'Λαμβάνεις αυτό το email επειδή αυτή η διεύθυνση χρησιμοποιήθηκε για εγγραφή ή σύνδεση στο Peto.',
    footerAutomated: 'Αυτό είναι αυτοματοποιημένο μήνυμα, παρακαλούμε μην απαντήσεις.',
    textAutomated: 'Αυτό είναι ένα αυτοματοποιημένο μήνυμα από το Peto. Παρακαλούμε μην απαντήσεις.',
    signOff: 'Η ομάδα του Peto',
    tagline: 'Το ιστορικό του κατοικιδίου σου, πάντα μαζί σου.',
  },
  mk: {
    verify: {
      subject: 'Потврди го твојот email на Peto',
      heading: 'Потврди го твојот email',
      intro: 'Искористи го кодот подолу за да ја потврдиш твојата email адреса и да го завршиш поставувањето на твојата сметка на Peto.',
      ignore: 'Ако не си создал сметка на Peto, слободно занемари го овој email.',
    },
    reset: {
      subject: 'Твојот код за ресетирање на лозинката на Peto',
      heading: 'Ресетирај ја твојата лозинка',
      intro: 'Искористи го кодот подолу за да ја ресетираш твојата лозинка на Peto. Ако ја препознаваш оваа активност, не е потребно ништо друго за кодот.',
      ignore: 'Ако не побара ресетирање на лозинката, слободно занемари го овој email, твојата сметка останува безбедна.',
    },
    expiresIn: 'Овој код истекува за {min} минути.',
    cta: 'Отвори Peto',
    footerWhy: 'Го добиваш овој email бидејќи оваа адреса беше искористена за регистрација или најава на Peto.',
    footerAutomated: 'Ова е автоматска порака, те молиме не одговарај.',
    textAutomated: 'Ова е автоматска порака од Peto. Те молиме не одговарај.',
    signOff: 'Тимот на Peto',
    tagline: 'Податоците на твоето милениче, секогаш со тебе.',
  },
  cnr: {
    verify: {
      subject: 'Potvrdi svoj Peto e-mail',
      heading: 'Potvrdi svoj e-mail',
      intro: 'Upotrijebi kôd ispod da potvrdiš svoju e-mail adresu i završiš postavljanje svog Peto naloga.',
      ignore: 'Ako nijesi kreirao Peto nalog, slobodno zanemari ovu poruku.',
    },
    reset: {
      subject: 'Tvoj kôd za resetovanje lozinke za Peto',
      heading: 'Resetuj svoju lozinku',
      intro: 'Upotrijebi kôd ispod da resetuješ svoju Peto lozinku. Ako prepoznaješ ovu aktivnost, sa kôdom ne moraš učiniti ništa više.',
      ignore: 'Ako nijesi zatražio resetovanje lozinke, slobodno zanemari ovu poruku, tvoj nalog ostaje bezbjedan.',
    },
    expiresIn: 'Ovaj kôd ističe za {min} minuta.',
    cta: 'Otvori Peto',
    footerWhy: 'Primaš ovu poruku jer je ova adresa korišćena za registraciju ili prijavu na Peto.',
    footerAutomated: 'Ovo je automatska poruka, molimo ne odgovaraj.',
    textAutomated: 'Ovo je automatska poruka od Peto. Molimo ne odgovaraj.',
    signOff: 'Peto tim',
    tagline: 'Podaci o tvom ljubimcu, uvijek uz tebe.',
  },
};

/** Localized email copy for `locale`, falling back to English. */
export function emailMessages(locale?: string | null): EmailMessages {
  return (locale && MESSAGES[locale as SupportedLocale]) || MESSAGES.en;
}

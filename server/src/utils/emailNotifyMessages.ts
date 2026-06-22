import type { SupportedLocale } from './locale';

/**
 * Localized copy for NON-code transactional emails: welcome, password-changed,
 * and the booking lifecycle (confirmed / requested / new-for-clinic / cancelled /
 * rescheduled / reminder / completed-review). `{clinic}`, `{customer}` and
 * `{service}` placeholders are filled in by mailNotify.ts. Keep these dash-free.
 * Headings double as the email subject. Falls back to English for any gap.
 */
export interface NotifyMessages {
  labels: {
    when: string;
    service: string;
    pet: string;
    clinic: string;
    customer: string;
    newTime: string;
    previousTime: string;
    reason: string;
  };
  cta: { viewBooking: string; leaveReview: string };
  welcome: { heading: string; consumer: string; business: string };
  passwordChanged: { heading: string; intro: string; note: string };
  booking: {
    confirmed: { heading: string; intro: string };
    requested: { heading: string; intro: string };
    newForClinic: { heading: string; intro: string };
    cancelled: { heading: string; intro: string };
    rescheduled: { heading: string; intro: string };
    reminder: { heading: string; intro: string };
    completed: { heading: string; intro: string };
  };
}

const MESSAGES: Record<SupportedLocale, NotifyMessages> = {
  en: {
    labels: { when: 'When', service: 'Service', pet: 'Pet', clinic: 'Clinic', customer: 'Customer', newTime: 'New time', previousTime: 'Previous time', reason: 'Reason' },
    cta: { viewBooking: 'View booking', leaveReview: 'Leave a review' },
    welcome: {
      heading: 'Welcome to Peto',
      consumer: "Your email is confirmed and your account is ready. Find trusted vets and pet services near you, book in a tap, and keep all your pet's records in one place.",
      business: 'Your email is confirmed and your business account is ready. Manage your bookings, services and customers, and message pet owners, all from one place.',
    },
    passwordChanged: {
      heading: 'Your password was changed',
      intro: 'This is a confirmation that the password for your Peto account was just changed.',
      note: "If you didn't make this change, reset your password immediately and contact us.",
    },
    booking: {
      confirmed: { heading: 'Booking confirmed', intro: 'Your appointment at {clinic} is confirmed. The details are below.' },
      requested: { heading: 'Booking requested', intro: "Your request was sent to {clinic}. You'll be notified as soon as it's confirmed." },
      newForClinic: { heading: 'New booking', intro: '{customer} just booked {service}. The details are below.' },
      cancelled: { heading: 'Booking cancelled', intro: 'This appointment has been cancelled.' },
      rescheduled: { heading: 'Booking rescheduled', intro: 'This appointment has been moved to a new time.' },
      reminder: { heading: 'Appointment reminder', intro: 'This is a reminder for your upcoming appointment at {clinic}.' },
      completed: { heading: 'How was your visit?', intro: "Thanks for visiting {clinic}. We'd love to hear how it went, your review helps other pet owners." },
    },
  },
  es: {
    labels: { when: 'Cuándo', service: 'Servicio', pet: 'Mascota', clinic: 'Clínica', customer: 'Cliente', newTime: 'Nueva hora', previousTime: 'Hora anterior', reason: 'Motivo' },
    cta: { viewBooking: 'Ver reserva', leaveReview: 'Dejar una reseña' },
    welcome: {
      heading: 'Te damos la bienvenida a Peto',
      consumer: 'Tu correo está confirmado y tu cuenta lista. Encuentra veterinarios y servicios de confianza cerca de ti, reserva con un toque y guarda el historial de tu mascota en un solo lugar.',
      business: 'Tu correo está confirmado y tu cuenta de negocio está lista. Gestiona tus reservas, servicios y clientes, y escribe a los dueños de mascotas, todo desde un solo lugar.',
    },
    passwordChanged: {
      heading: 'Tu contraseña ha cambiado',
      intro: 'Te confirmamos que la contraseña de tu cuenta de Peto se acaba de cambiar.',
      note: 'Si no fuiste tú, restablece tu contraseña de inmediato y contáctanos.',
    },
    booking: {
      confirmed: { heading: 'Reserva confirmada', intro: 'Tu cita en {clinic} está confirmada. Los detalles están abajo.' },
      requested: { heading: 'Reserva solicitada', intro: 'Tu solicitud se envió a {clinic}. Te avisaremos en cuanto se confirme.' },
      newForClinic: { heading: 'Nueva reserva', intro: '{customer} acaba de reservar {service}. Los detalles están abajo.' },
      cancelled: { heading: 'Reserva cancelada', intro: 'Esta cita ha sido cancelada.' },
      rescheduled: { heading: 'Reserva reprogramada', intro: 'Esta cita se ha movido a una nueva hora.' },
      reminder: { heading: 'Recordatorio de cita', intro: 'Te recordamos tu próxima cita en {clinic}.' },
      completed: { heading: '¿Qué tal tu visita?', intro: 'Gracias por visitar {clinic}. Nos encantaría saber cómo fue, tu reseña ayuda a otros dueños de mascotas.' },
    },
  },
  fr: {
    labels: { when: 'Quand', service: 'Service', pet: 'Animal', clinic: 'Établissement', customer: 'Client', newTime: 'Nouvel horaire', previousTime: 'Ancien horaire', reason: 'Motif' },
    cta: { viewBooking: 'Voir la réservation', leaveReview: 'Laisser un avis' },
    welcome: {
      heading: 'Bienvenue sur Peto',
      consumer: "Votre e-mail est confirmé et votre compte est prêt. Trouvez des vétérinaires et services de confiance près de chez vous, réservez en un geste et gardez le carnet de votre animal au même endroit.",
      business: "Votre e-mail est confirmé et votre compte professionnel est prêt. Gérez vos réservations, services et clients, et échangez avec les propriétaires d'animaux, le tout au même endroit.",
    },
    passwordChanged: {
      heading: 'Votre mot de passe a été modifié',
      intro: 'Ceci confirme que le mot de passe de votre compte Peto vient d\'être modifié.',
      note: "Si vous n'êtes pas à l'origine de ce changement, réinitialisez votre mot de passe immédiatement et contactez-nous.",
    },
    booking: {
      confirmed: { heading: 'Réservation confirmée', intro: 'Votre rendez-vous chez {clinic} est confirmé. Les détails sont ci-dessous.' },
      requested: { heading: 'Demande envoyée', intro: 'Votre demande a été envoyée à {clinic}. Vous serez prévenu dès qu\'elle sera confirmée.' },
      newForClinic: { heading: 'Nouvelle réservation', intro: '{customer} vient de réserver {service}. Les détails sont ci-dessous.' },
      cancelled: { heading: 'Réservation annulée', intro: 'Ce rendez-vous a été annulé.' },
      rescheduled: { heading: 'Réservation reprogrammée', intro: 'Ce rendez-vous a été déplacé à un nouvel horaire.' },
      reminder: { heading: 'Rappel de rendez-vous', intro: 'Ceci est un rappel pour votre prochain rendez-vous chez {clinic}.' },
      completed: { heading: "Comment s'est passée votre visite ?", intro: "Merci de votre visite chez {clinic}. Nous aimerions savoir comment cela s'est passé, votre avis aide d'autres propriétaires d'animaux." },
    },
  },
  de: {
    labels: { when: 'Wann', service: 'Leistung', pet: 'Tier', clinic: 'Anbieter', customer: 'Kunde', newTime: 'Neue Zeit', previousTime: 'Bisherige Zeit', reason: 'Grund' },
    cta: { viewBooking: 'Buchung ansehen', leaveReview: 'Bewertung abgeben' },
    welcome: {
      heading: 'Willkommen bei Peto',
      consumer: 'Deine E-Mail ist bestätigt und dein Konto ist bereit. Finde vertrauenswürdige Tierärzte und Services in deiner Nähe, buche mit einem Tipp und behalte alle Daten deines Haustiers an einem Ort.',
      business: 'Deine E-Mail ist bestätigt und dein Geschäftskonto ist bereit. Verwalte Buchungen, Leistungen und Kunden und schreibe mit Tierhaltern, alles an einem Ort.',
    },
    passwordChanged: {
      heading: 'Dein Passwort wurde geändert',
      intro: 'Hiermit bestätigen wir, dass das Passwort deines Peto-Kontos gerade geändert wurde.',
      note: 'Falls du das nicht warst, setze dein Passwort sofort zurück und kontaktiere uns.',
    },
    booking: {
      confirmed: { heading: 'Buchung bestätigt', intro: 'Dein Termin bei {clinic} ist bestätigt. Die Details findest du unten.' },
      requested: { heading: 'Anfrage gesendet', intro: 'Deine Anfrage wurde an {clinic} gesendet. Wir benachrichtigen dich, sobald sie bestätigt ist.' },
      newForClinic: { heading: 'Neue Buchung', intro: '{customer} hat gerade {service} gebucht. Die Details findest du unten.' },
      cancelled: { heading: 'Buchung storniert', intro: 'Dieser Termin wurde storniert.' },
      rescheduled: { heading: 'Termin verschoben', intro: 'Dieser Termin wurde auf eine neue Zeit verlegt.' },
      reminder: { heading: 'Terminerinnerung', intro: 'Dies ist eine Erinnerung an deinen bevorstehenden Termin bei {clinic}.' },
      completed: { heading: 'Wie war dein Besuch?', intro: 'Danke für deinen Besuch bei {clinic}. Wir würden gern hören, wie es war, deine Bewertung hilft anderen Tierhaltern.' },
    },
  },
  sq: {
    labels: { when: 'Kur', service: 'Shërbimi', pet: 'Kafsha', clinic: 'Klinika', customer: 'Klienti', newTime: 'Ora e re', previousTime: 'Ora e mëparshme', reason: 'Arsyeja' },
    cta: { viewBooking: 'Shiko rezervimin', leaveReview: 'Lër një vlerësim' },
    welcome: {
      heading: 'Mirë se erdhe në Peto',
      consumer: 'Email-i yt u konfirmua dhe llogaria jote është gati. Gjej veterinerë dhe shërbime të besueshme pranë teje, rezervo me një prekje dhe mbaji të dhënat e kafshës sate në një vend.',
      business: 'Email-i yt u konfirmua dhe llogaria jote e biznesit është gati. Menaxho rezervimet, shërbimet dhe klientët, dhe komuniko me pronarët e kafshëve, të gjitha në një vend.',
    },
    passwordChanged: {
      heading: 'Fjalëkalimi yt u ndryshua',
      intro: 'Ky është një konfirmim që fjalëkalimi i llogarisë sate në Peto sapo u ndryshua.',
      note: 'Nëse nuk ishe ti, rivendos menjëherë fjalëkalimin dhe na kontakto.',
    },
    booking: {
      confirmed: { heading: 'Rezervimi u konfirmua', intro: 'Takimi yt te {clinic} është konfirmuar. Detajet janë më poshtë.' },
      requested: { heading: 'Kërkesa u dërgua', intro: 'Kërkesa jote iu dërgua {clinic}. Do të njoftohesh sapo të konfirmohet.' },
      newForClinic: { heading: 'Rezervim i ri', intro: '{customer} sapo rezervoi {service}. Detajet janë më poshtë.' },
      cancelled: { heading: 'Rezervimi u anulua', intro: 'Ky takim është anuluar.' },
      rescheduled: { heading: 'Rezervimi u riplanifikua', intro: 'Ky takim u zhvendos në një orar të ri.' },
      reminder: { heading: 'Kujtesë takimi', intro: 'Kjo është një kujtesë për takimin tënd të ardhshëm te {clinic}.' },
      completed: { heading: 'Si shkoi vizita?', intro: 'Faleminderit që vizitove {clinic}. Do të donim të dëgjonim si shkoi, vlerësimi yt ndihmon pronarë të tjerë kafshësh.' },
    },
  },
  it: {
    labels: { when: 'Quando', service: 'Servizio', pet: 'Animale', clinic: 'Struttura', customer: 'Cliente', newTime: 'Nuovo orario', previousTime: 'Orario precedente', reason: 'Motivo' },
    cta: { viewBooking: 'Vedi prenotazione', leaveReview: 'Lascia una recensione' },
    welcome: {
      heading: 'Ti diamo il benvenuto su Peto',
      consumer: 'La tua email è confermata e il tuo account è pronto. Trova veterinari e servizi affidabili vicino a te, prenota con un tocco e tieni tutti i dati del tuo animale in un unico posto.',
      business: 'La tua email è confermata e il tuo account business è pronto. Gestisci prenotazioni, servizi e clienti e scrivi ai proprietari di animali, tutto in un unico posto.',
    },
    passwordChanged: {
      heading: 'La tua password è stata cambiata',
      intro: 'Ti confermiamo che la password del tuo account Peto è appena stata cambiata.',
      note: 'Se non sei stato tu, reimposta subito la password e contattaci.',
    },
    booking: {
      confirmed: { heading: 'Prenotazione confermata', intro: 'Il tuo appuntamento presso {clinic} è confermato. I dettagli sono qui sotto.' },
      requested: { heading: 'Richiesta inviata', intro: 'La tua richiesta è stata inviata a {clinic}. Ti avviseremo non appena verrà confermata.' },
      newForClinic: { heading: 'Nuova prenotazione', intro: '{customer} ha appena prenotato {service}. I dettagli sono qui sotto.' },
      cancelled: { heading: 'Prenotazione annullata', intro: 'Questo appuntamento è stato annullato.' },
      rescheduled: { heading: 'Prenotazione riprogrammata', intro: 'Questo appuntamento è stato spostato a un nuovo orario.' },
      reminder: { heading: 'Promemoria appuntamento', intro: 'Questo è un promemoria per il tuo prossimo appuntamento presso {clinic}.' },
      completed: { heading: "Com'è andata la visita?", intro: "Grazie per aver visitato {clinic}. Ci piacerebbe sapere com'è andata, la tua recensione aiuta altri proprietari di animali." },
    },
  },
  tr: {
    labels: { when: 'Ne zaman', service: 'Hizmet', pet: 'Evcil hayvan', clinic: 'İşletme', customer: 'Müşteri', newTime: 'Yeni saat', previousTime: 'Önceki saat', reason: 'Sebep' },
    cta: { viewBooking: 'Rezervasyonu gör', leaveReview: 'Değerlendirme bırak' },
    welcome: {
      heading: "Peto'ya hoş geldin",
      consumer: 'E-postan doğrulandı ve hesabın hazır. Yakınındaki güvenilir veterinerleri ve hizmetleri bul, tek dokunuşla rezervasyon yap ve evcil hayvanının tüm kayıtlarını tek bir yerde tut.',
      business: 'E-postan doğrulandı ve işletme hesabın hazır. Rezervasyonlarını, hizmetlerini ve müşterilerini yönet, evcil hayvan sahipleriyle yaz, hepsi tek bir yerde.',
    },
    passwordChanged: {
      heading: 'Şifren değiştirildi',
      intro: 'Bu, Peto hesabının şifresinin az önce değiştirildiğine dair bir onaydır.',
      note: 'Bu değişikliği sen yapmadıysan şifreni hemen sıfırla ve bizimle iletişime geç.',
    },
    booking: {
      confirmed: { heading: 'Rezervasyon onaylandı', intro: '{clinic} işletmesindeki randevun onaylandı. Ayrıntılar aşağıda.' },
      requested: { heading: 'Talep gönderildi', intro: 'Talebin {clinic} işletmesine gönderildi. Onaylandığında sana haber vereceğiz.' },
      newForClinic: { heading: 'Yeni rezervasyon', intro: '{customer} az önce {service} için rezervasyon yaptı. Ayrıntılar aşağıda.' },
      cancelled: { heading: 'Rezervasyon iptal edildi', intro: 'Bu randevu iptal edildi.' },
      rescheduled: { heading: 'Rezervasyon ertelendi', intro: 'Bu randevu yeni bir saate taşındı.' },
      reminder: { heading: 'Randevu hatırlatması', intro: 'Bu, {clinic} işletmesindeki yaklaşan randevun için bir hatırlatmadır.' },
      completed: { heading: 'Ziyaretin nasıldı?', intro: '{clinic} işletmesini ziyaret ettiğin için teşekkürler. Nasıl geçtiğini duymak isteriz, değerlendirmen diğer evcil hayvan sahiplerine yardımcı olur.' },
    },
  },
  pl: {
    labels: { when: 'Kiedy', service: 'Usługa', pet: 'Zwierzak', clinic: 'Placówka', customer: 'Klient', newTime: 'Nowy termin', previousTime: 'Poprzedni termin', reason: 'Powód' },
    cta: { viewBooking: 'Zobacz rezerwację', leaveReview: 'Wystaw opinię' },
    welcome: {
      heading: 'Witamy w Peto',
      consumer: 'Twój e-mail został potwierdzony, a konto jest gotowe. Znajdź zaufanych weterynarzy i usługi w pobliżu, rezerwuj jednym dotknięciem i trzymaj wszystkie dane pupila w jednym miejscu.',
      business: 'Twój e-mail został potwierdzony, a konto firmowe jest gotowe. Zarządzaj rezerwacjami, usługami i klientami oraz pisz z właścicielami zwierząt, wszystko w jednym miejscu.',
    },
    passwordChanged: {
      heading: 'Twoje hasło zostało zmienione',
      intro: 'To potwierdzenie, że hasło do Twojego konta Peto zostało właśnie zmienione.',
      note: 'Jeśli to nie Ty, natychmiast zresetuj hasło i skontaktuj się z nami.',
    },
    booking: {
      confirmed: { heading: 'Rezerwacja potwierdzona', intro: 'Twoja wizyta w {clinic} została potwierdzona. Szczegóły poniżej.' },
      requested: { heading: 'Prośba wysłana', intro: 'Twoja prośba została wysłana do {clinic}. Powiadomimy Cię, gdy tylko zostanie potwierdzona.' },
      newForClinic: { heading: 'Nowa rezerwacja', intro: '{customer} właśnie zarezerwował: {service}. Szczegóły poniżej.' },
      cancelled: { heading: 'Rezerwacja anulowana', intro: 'Ta wizyta została anulowana.' },
      rescheduled: { heading: 'Rezerwacja przełożona', intro: 'Ta wizyta została przeniesiona na nowy termin.' },
      reminder: { heading: 'Przypomnienie o wizycie', intro: 'To przypomnienie o Twojej nadchodzącej wizycie w {clinic}.' },
      completed: { heading: 'Jak minęła wizyta?', intro: 'Dziękujemy za wizytę w {clinic}. Chętnie poznamy Twoją opinię, pomaga ona innym właścicielom zwierząt.' },
    },
  },
  hr: {
    labels: { when: 'Kada', service: 'Usluga', pet: 'Ljubimac', clinic: 'Ustanova', customer: 'Klijent', newTime: 'Novo vrijeme', previousTime: 'Prethodno vrijeme', reason: 'Razlog' },
    cta: { viewBooking: 'Pogledaj rezervaciju', leaveReview: 'Ostavi recenziju' },
    welcome: {
      heading: 'Dobro došli u Peto',
      consumer: 'Tvoja e-pošta je potvrđena i račun je spreman. Pronađi pouzdane veterinare i usluge u blizini, rezerviraj jednim dodirom i čuvaj sve podatke o ljubimcu na jednom mjestu.',
      business: 'Tvoja e-pošta je potvrđena i poslovni račun je spreman. Upravljaj rezervacijama, uslugama i klijentima te dopisuj se s vlasnicima ljubimaca, sve na jednom mjestu.',
    },
    passwordChanged: {
      heading: 'Tvoja lozinka je promijenjena',
      intro: 'Ovo je potvrda da je lozinka za tvoj Peto račun upravo promijenjena.',
      note: 'Ako to nisi bio ti, odmah promijeni lozinku i javi nam se.',
    },
    booking: {
      confirmed: { heading: 'Rezervacija potvrđena', intro: 'Tvoj termin u {clinic} je potvrđen. Pojedinosti su u nastavku.' },
      requested: { heading: 'Zahtjev poslan', intro: 'Tvoj zahtjev poslan je u {clinic}. Obavijestit ćemo te čim bude potvrđen.' },
      newForClinic: { heading: 'Nova rezervacija', intro: '{customer} je upravo rezervirao: {service}. Pojedinosti su u nastavku.' },
      cancelled: { heading: 'Rezervacija otkazana', intro: 'Ovaj termin je otkazan.' },
      rescheduled: { heading: 'Termin pomaknut', intro: 'Ovaj termin premješten je na novo vrijeme.' },
      reminder: { heading: 'Podsjetnik na termin', intro: 'Ovo je podsjetnik na tvoj nadolazeći termin u {clinic}.' },
      completed: { heading: 'Kako je prošao posjet?', intro: 'Hvala što si posjetio {clinic}. Rado bismo čuli kako je bilo, tvoja recenzija pomaže drugim vlasnicima ljubimaca.' },
    },
  },
  el: {
    labels: { when: 'Πότε', service: 'Υπηρεσία', pet: 'Κατοικίδιο', clinic: 'Κατάστημα', customer: 'Πελάτης', newTime: 'Νέα ώρα', previousTime: 'Προηγούμενη ώρα', reason: 'Λόγος' },
    cta: { viewBooking: 'Προβολή κράτησης', leaveReview: 'Άφησε αξιολόγηση' },
    welcome: {
      heading: 'Καλώς ήρθες στο Peto',
      consumer: 'Το email σου επιβεβαιώθηκε και ο λογαριασμός σου είναι έτοιμος. Βρες αξιόπιστους κτηνιάτρους και υπηρεσίες κοντά σου, κάνε κράτηση με ένα άγγιγμα και κράτα όλα τα στοιχεία του κατοικιδίου σου σε ένα μέρος.',
      business: 'Το email σου επιβεβαιώθηκε και ο επαγγελματικός σου λογαριασμός είναι έτοιμος. Διαχειρίσου κρατήσεις, υπηρεσίες και πελάτες και επικοινώνησε με ιδιοκτήτες κατοικιδίων, όλα από ένα μέρος.',
    },
    passwordChanged: {
      heading: 'Ο κωδικός σου άλλαξε',
      intro: 'Αυτή είναι μια επιβεβαίωση ότι ο κωδικός του λογαριασμού σου στο Peto μόλις άλλαξε.',
      note: 'Αν δεν έκανες εσύ αυτή την αλλαγή, επανάφερε αμέσως τον κωδικό σου και επικοινώνησε μαζί μας.',
    },
    booking: {
      confirmed: { heading: 'Η κράτηση επιβεβαιώθηκε', intro: 'Το ραντεβού σου στο {clinic} επιβεβαιώθηκε. Οι λεπτομέρειες είναι παρακάτω.' },
      requested: { heading: 'Το αίτημα στάλθηκε', intro: 'Το αίτημά σου στάλθηκε στο {clinic}. Θα ειδοποιηθείς μόλις επιβεβαιωθεί.' },
      newForClinic: { heading: 'Νέα κράτηση', intro: 'Ο/Η {customer} μόλις έκλεισε {service}. Οι λεπτομέρειες είναι παρακάτω.' },
      cancelled: { heading: 'Η κράτηση ακυρώθηκε', intro: 'Αυτό το ραντεβού ακυρώθηκε.' },
      rescheduled: { heading: 'Η κράτηση μετατέθηκε', intro: 'Αυτό το ραντεβού μεταφέρθηκε σε νέα ώρα.' },
      reminder: { heading: 'Υπενθύμιση ραντεβού', intro: 'Αυτή είναι μια υπενθύμιση για το επερχόμενο ραντεβού σου στο {clinic}.' },
      completed: { heading: 'Πώς ήταν η επίσκεψη;', intro: 'Ευχαριστούμε που επισκέφθηκες το {clinic}. Θα θέλαμε να μάθουμε πώς ήταν, η αξιολόγησή σου βοηθά άλλους ιδιοκτήτες κατοικιδίων.' },
    },
  },
  mk: {
    labels: { when: 'Кога', service: 'Услуга', pet: 'Милениче', clinic: 'Установа', customer: 'Клиент', newTime: 'Ново време', previousTime: 'Претходно време', reason: 'Причина' },
    cta: { viewBooking: 'Погледни резервација', leaveReview: 'Остави рецензија' },
    welcome: {
      heading: 'Добре дојде во Peto',
      consumer: 'Твојот email е потврден и сметката е подготвена. Најди доверливи ветеринари и услуги во близина, резервирај со еден допир и чувај ги сите податоци за твоето милениче на едно место.',
      business: 'Твојот email е потврден и деловната сметка е подготвена. Управувај со резервации, услуги и клиенти и допишувај се со сопствениците на миленичиња, сè на едно место.',
    },
    passwordChanged: {
      heading: 'Твојата лозинка е променета',
      intro: 'Ова е потврда дека лозинката за твојата сметка на Peto штотуку беше променета.',
      note: 'Ако ова не беше ти, веднаш ресетирај ја лозинката и контактирај нè.',
    },
    booking: {
      confirmed: { heading: 'Резервацијата е потврдена', intro: 'Твојот термин во {clinic} е потврден. Деталите се подолу.' },
      requested: { heading: 'Барањето е испратено', intro: 'Твоето барање е испратено до {clinic}. Ќе те известиме штом биде потврдено.' },
      newForClinic: { heading: 'Нова резервација', intro: '{customer} штотуку резервираше {service}. Деталите се подолу.' },
      cancelled: { heading: 'Резервацијата е откажана', intro: 'Овој термин е откажан.' },
      rescheduled: { heading: 'Терминот е презакажан', intro: 'Овој термин е преместен на ново време.' },
      reminder: { heading: 'Потсетник за термин', intro: 'Ова е потсетник за твојот претстоен термин во {clinic}.' },
      completed: { heading: 'Како помина посетата?', intro: 'Ти благодариме што го посети {clinic}. Сакаме да чуеме како беше, твојата рецензија им помага на другите сопственици на миленичиња.' },
    },
  },
  cnr: {
    labels: { when: 'Kada', service: 'Usluga', pet: 'Ljubimac', clinic: 'Ustanova', customer: 'Klijent', newTime: 'Novo vrijeme', previousTime: 'Prethodno vrijeme', reason: 'Razlog' },
    cta: { viewBooking: 'Pogledaj rezervaciju', leaveReview: 'Ostavi recenziju' },
    welcome: {
      heading: 'Dobro došli u Peto',
      consumer: 'Tvoj e-mail je potvrđen i nalog je spreman. Pronađi pouzdane veterinare i usluge u blizini, rezerviši jednim dodirom i čuvaj sve podatke o ljubimcu na jednom mjestu.',
      business: 'Tvoj e-mail je potvrđen i poslovni nalog je spreman. Upravljaj rezervacijama, uslugama i klijentima i dopisuj se sa vlasnicima ljubimaca, sve na jednom mjestu.',
    },
    passwordChanged: {
      heading: 'Tvoja lozinka je promijenjena',
      intro: 'Ovo je potvrda da je lozinka za tvoj Peto nalog upravo promijenjena.',
      note: 'Ako to nijesi bio ti, odmah resetuj lozinku i javi nam se.',
    },
    booking: {
      confirmed: { heading: 'Rezervacija potvrđena', intro: 'Tvoj termin u {clinic} je potvrđen. Detalji su ispod.' },
      requested: { heading: 'Zahtjev poslat', intro: 'Tvoj zahtjev je poslat u {clinic}. Obavijestićemo te čim bude potvrđen.' },
      newForClinic: { heading: 'Nova rezervacija', intro: '{customer} je upravo rezervisao: {service}. Detalji su ispod.' },
      cancelled: { heading: 'Rezervacija otkazana', intro: 'Ovaj termin je otkazan.' },
      rescheduled: { heading: 'Termin pomjeren', intro: 'Ovaj termin je premješten na novo vrijeme.' },
      reminder: { heading: 'Podsjetnik na termin', intro: 'Ovo je podsjetnik na tvoj predstojeći termin u {clinic}.' },
      completed: { heading: 'Kako je prošla posjeta?', intro: 'Hvala što si posjetio {clinic}. Rado bismo čuli kako je bilo, tvoja recenzija pomaže drugim vlasnicima ljubimaca.' },
    },
  },
};

/** Localized notification-email copy for `locale`, falling back to English. */
export function notifyMessages(locale?: string | null): NotifyMessages {
  return (locale && MESSAGES[locale as SupportedLocale]) || MESSAGES.en;
}

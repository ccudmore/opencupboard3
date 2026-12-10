// Translations for the public /book page. The English text is the key, so a string that has no
// translation (or a language that isn't loaded yet) simply shows in English.
//
// To add a language: add it to LANGUAGES and give it a dictionary in `dictionaries`.
// Server messages (errors) arrive in English from the server and are looked up here by their exact
// English text, so if one is reworded on the server, update it here too.

export type Lang = "en" | "fr" | "ar" | "es";

export const LANGUAGES: {
  code: Lang;
  name: string; // in its own language
  dir: "ltr" | "rtl";
  locale: string; // for dates and times
}[] = [
  { code: "en", name: "English", dir: "ltr", locale: "en-CA" },
  { code: "fr", name: "Français", dir: "ltr", locale: "fr-CA" },
  // Western digits (u-nu-latn), so times match what staff see and say
  { code: "ar", name: "العربية", dir: "rtl", locale: "ar-u-nu-latn" },
  { code: "es", name: "Español", dir: "ltr", locale: "es-MX" },
];

export const DEFAULT_LANG: Lang = "en";
export const isLang = (v: unknown): v is Lang =>
  LANGUAGES.some((l) => l.code === v);

/** The first supported language in the browser's list of preferred languages. */
export function browserLang(prefs: readonly string[]): Lang {
  for (const p of prefs) {
    const code = p.toLowerCase().slice(0, 2);
    if (isLang(code)) return code;
  }
  return DEFAULT_LANG;
}

type Dict = Record<string, string>;

const fr: Dict = {
  "The check was not completed. Please try again.":
    "La vérification n'a pas été complétée. Veuillez réessayer.",
  "Important: at your first service date, every member of your household must show ID that includes their address.":
    "Important : lors de votre première date de service, chaque membre de votre ménage doit présenter une pièce d'identité indiquant son adresse.",
  "Book an appointment": "Prendre rendez-vous",
  Language: "Langue",
  "Do you have a household ID?": "Avez-vous un identifiant de ménage?",
  "If you have used our food bank before, we gave you a short ID. You can find it on your confirmation email.":
    "Si vous avez déjà utilisé notre banque alimentaire, nous vous avons remis un court identifiant. Vous le trouverez dans votre courriel de confirmation.",
  "Yes, I have an ID": "Oui, j'ai un identifiant",
  "No, I am new here": "Non, je suis nouveau",
  "Your household ID": "Votre identifiant de ménage",
  "Checking…": "Vérification…",
  Continue: "Continuer",
  Back: "Retour",
  Done: "Terminé",
  "Enter your ID.": "Entrez votre identifiant.",
  "Your next appointment": "Votre prochain rendez-vous",
  "You can book an appointment on or after {date}.":
    "Vous pouvez prendre rendez-vous à partir du {date}.",
  "You can book an appointment now.":
    "Vous pouvez prendre rendez-vous dès maintenant.",
  "Available appointments": "Rendez-vous disponibles",
  "There are no appointments available for you right now. Please check back soon.":
    "Aucun rendez-vous n'est disponible pour vous en ce moment. Veuillez revenir bientôt.",
  "Your appointment is confirmed by our team. You will get a confirmation letter once it is.":
    "Votre rendez-vous est confirmé par notre équipe. Vous recevrez une lettre de confirmation une fois qu'il le sera.",
  "Your appointments so far": "Vos rendez-vous jusqu'à présent",
  "No appointments yet.": "Aucun rendez-vous pour l'instant.",
  "Waiting for confirmation": "En attente de confirmation",
  Confirmed: "Confirmé",
  Completed: "Terminé",
  Missed: "Manqué",
  Cancelled: "Annulé",
  "Your appointment request was sent.":
    "Votre demande de rendez-vous a été envoyée.",
  "{day} at {time}": "{day} à {time}",
  "It is waiting for our team to confirm it. You will get a confirmation letter when they do.":
    "Elle attend la confirmation de notre équipe. Vous recevrez une lettre de confirmation dès qu'elle sera confirmée.",
  "Your sign-up is still waiting for our team to approve it. We will contact you soon.":
    "Votre inscription attend toujours l'approbation de notre équipe. Nous vous contacterons bientôt.",
  "This household cannot book online right now. Please contact us for help.":
    "Ce ménage ne peut pas prendre rendez-vous en ligne pour le moment. Veuillez nous contacter pour obtenir de l'aide.",
  "Thank you. We got your information.":
    "Merci. Nous avons bien reçu vos renseignements.",
  "Our team will review it and contact you. Once you are approved, you will get a household ID and can book your appointment here.":
    "Notre équipe les examinera et vous contactera. Une fois votre inscription approuvée, vous recevrez un identifiant de ménage et pourrez prendre rendez-vous ici.",
  "Tell us about your household": "Parlez-nous de votre ménage",
  "First name": "Prénom",
  "Last name": "Nom de famille",
  "Street address": "Adresse municipale",
  City: "Ville",
  "Postal code": "Code postal",
  "Email address": "Adresse courriel",
  "Phone number": "Numéro de téléphone",
  "Please give an email address or a phone number, so we can reach you.":
    "Veuillez indiquer une adresse courriel ou un numéro de téléphone afin que nous puissions vous joindre.",
  "Adults in the household": "Adultes dans le ménage",
  "Children in the household": "Enfants dans le ménage",
  "Dietary restrictions": "Restrictions alimentaires",
  Vegetarian: "Végétarien",
  Vegan: "Végétalien",
  Halal: "Halal",
  Kosher: "Casher",
  "Gluten-free": "Sans gluten",
  "Dairy-free": "Sans produits laitiers",
  "Anything else we should know?": "Autre chose que nous devrions savoir?",
  Send: "Envoyer",
  "Sending…": "Envoi…",
  // from the server
  "We could not find that ID. Please check it and try again.":
    "Nous n'avons pas trouvé cet identifiant. Veuillez le vérifier et réessayer.",
  "Too many tries. Please wait a few minutes and try again, or contact us.":
    "Trop de tentatives. Veuillez attendre quelques minutes et réessayer, ou nous contacter.",
  "This household cannot book online right now. Please contact us.":
    "Ce ménage ne peut pas prendre rendez-vous en ligne pour le moment. Veuillez nous contacter.",
  "Choose an appointment.": "Choisissez un rendez-vous.",
  "That appointment is no longer available. Please choose another.":
    "Ce rendez-vous n'est plus disponible. Veuillez en choisir un autre.",
  "Sorry, that appointment was just taken. Please choose another.":
    "Désolé, ce rendez-vous vient d'être pris. Veuillez en choisir un autre.",
  "You are not able to book that date yet.":
    "Vous ne pouvez pas encore réserver cette date.",
  "You already have an appointment on that day.":
    "Vous avez déjà un rendez-vous ce jour-là.",
  "That appointment may have just been taken. Please try again.":
    "Ce rendez-vous vient peut-être d'être pris. Veuillez réessayer.",
  "Something went wrong. Please try again.":
    "Un problème est survenu. Veuillez réessayer.",
  "Something went wrong. Please try again, or contact us.":
    "Un problème est survenu. Veuillez réessayer ou nous contacter.",
  "Enter your first name": "Entrez votre prénom",
  "Enter your last name": "Entrez votre nom de famille",
  "Enter your street address": "Entrez votre adresse municipale",
  "Enter your city": "Entrez votre ville",
  "Enter a valid postal code (e.g. K1A 0B1)":
    "Entrez un code postal valide (p. ex. K1A 0B1)",
  "Enter a valid email address": "Entrez une adresse courriel valide",
  "Enter a valid phone number (e.g. 613-555-1234)":
    "Entrez un numéro de téléphone valide (p. ex. 613-555-1234)",
  "Enter how many adults are in your household":
    "Entrez le nombre d'adultes dans votre ménage",
  "Enter an email address or a phone number so we can reach you":
    "Entrez une adresse courriel ou un numéro de téléphone afin que nous puissions vous joindre",
  "The request failed. Check your connection and try again.":
    "La requête a échoué. Vérifiez votre connexion et réessayez.",
  "The request failed.": "La requête a échoué.",
  "Please sign in again.": "Veuillez vous reconnecter.",
};

const es: Dict = {
  "The check was not completed. Please try again.":
    "No se completó la verificación. Inténtelo de nuevo.",
  "Important: at your first service date, every member of your household must show ID that includes their address.":
    "Importante: en su primera fecha de servicio, cada miembro de su hogar debe presentar una identificación que incluya su dirección.",
  "Book an appointment": "Reservar una cita",
  Language: "Idioma",
  "Do you have a household ID?": "¿Tiene un número de identificación del hogar?",
  "If you have used our food bank before, we gave you a short ID. You can find it on your confirmation email.":
    "Si ya ha usado nuestro banco de alimentos, le dimos un número de identificación corto. Lo encontrará en su correo de confirmación.",
  "Yes, I have an ID": "Sí, tengo un número",
  "No, I am new here": "No, soy nuevo aquí",
  "Your household ID": "Su número de identificación del hogar",
  "Checking…": "Verificando…",
  Continue: "Continuar",
  Back: "Atrás",
  Done: "Listo",
  "Enter your ID.": "Escriba su número de identificación.",
  "Your next appointment": "Su próxima cita",
  "You can book an appointment on or after {date}.":
    "Puede reservar una cita a partir del {date}.",
  "You can book an appointment now.": "Puede reservar una cita ahora.",
  "Available appointments": "Citas disponibles",
  "There are no appointments available for you right now. Please check back soon.":
    "No hay citas disponibles para usted en este momento. Vuelva a consultar pronto.",
  "Your appointment is confirmed by our team. You will get a confirmation letter once it is.":
    "Nuestro equipo confirmará su cita. Recibirá una carta de confirmación cuando lo haga.",
  "Your appointments so far": "Sus citas hasta ahora",
  "No appointments yet.": "Aún no hay citas.",
  "Waiting for confirmation": "Esperando confirmación",
  Confirmed: "Confirmada",
  Completed: "Completada",
  Missed: "No asistió",
  Cancelled: "Cancelada",
  "Your appointment request was sent.": "Su solicitud de cita fue enviada.",
  "{day} at {time}": "{day} a las {time}",
  "It is waiting for our team to confirm it. You will get a confirmation letter when they do.":
    "Está esperando que nuestro equipo la confirme. Recibirá una carta de confirmación cuando lo haga.",
  "Your sign-up is still waiting for our team to approve it. We will contact you soon.":
    "Su registro aún espera la aprobación de nuestro equipo. Nos pondremos en contacto pronto.",
  "This household cannot book online right now. Please contact us for help.":
    "Este hogar no puede reservar en línea en este momento. Comuníquese con nosotros para recibir ayuda.",
  "Thank you. We got your information.": "Gracias. Recibimos su información.",
  "Our team will review it and contact you. Once you are approved, you will get a household ID and can book your appointment here.":
    "Nuestro equipo la revisará y se pondrá en contacto con usted. Una vez aprobado, recibirá un número de identificación del hogar y podrá reservar su cita aquí.",
  "Tell us about your household": "Cuéntenos sobre su hogar",
  "First name": "Nombre",
  "Last name": "Apellido",
  "Street address": "Dirección",
  City: "Ciudad",
  "Postal code": "Código postal",
  "Email address": "Correo electrónico",
  "Phone number": "Número de teléfono",
  "Please give an email address or a phone number, so we can reach you.":
    "Indique un correo electrónico o un número de teléfono para que podamos comunicarnos con usted.",
  "Adults in the household": "Adultos en el hogar",
  "Children in the household": "Niños en el hogar",
  "Dietary restrictions": "Restricciones alimentarias",
  Vegetarian: "Vegetariano",
  Vegan: "Vegano",
  Halal: "Halal",
  Kosher: "Kosher",
  "Gluten-free": "Sin gluten",
  "Dairy-free": "Sin lácteos",
  "Anything else we should know?": "¿Algo más que debamos saber?",
  Send: "Enviar",
  "Sending…": "Enviando…",
  "We could not find that ID. Please check it and try again.":
    "No encontramos ese número de identificación. Revíselo e inténtelo de nuevo.",
  "Too many tries. Please wait a few minutes and try again, or contact us.":
    "Demasiados intentos. Espere unos minutos e inténtelo de nuevo, o comuníquese con nosotros.",
  "This household cannot book online right now. Please contact us.":
    "Este hogar no puede reservar en línea en este momento. Comuníquese con nosotros.",
  "Choose an appointment.": "Elija una cita.",
  "That appointment is no longer available. Please choose another.":
    "Esa cita ya no está disponible. Elija otra.",
  "Sorry, that appointment was just taken. Please choose another.":
    "Lo sentimos, esa cita acaba de ser tomada. Elija otra.",
  "You are not able to book that date yet.":
    "Todavía no puede reservar esa fecha.",
  "You already have an appointment on that day.":
    "Ya tiene una cita ese día.",
  "That appointment may have just been taken. Please try again.":
    "Es posible que esa cita acabe de ser tomada. Inténtelo de nuevo.",
  "Something went wrong. Please try again.":
    "Algo salió mal. Inténtelo de nuevo.",
  "Something went wrong. Please try again, or contact us.":
    "Algo salió mal. Inténtelo de nuevo o comuníquese con nosotros.",
  "Enter your first name": "Escriba su nombre",
  "Enter your last name": "Escriba su apellido",
  "Enter your street address": "Escriba su dirección",
  "Enter your city": "Escriba su ciudad",
  "Enter a valid postal code (e.g. K1A 0B1)":
    "Escriba un código postal válido (p. ej., K1A 0B1)",
  "Enter a valid email address": "Escriba un correo electrónico válido",
  "Enter a valid phone number (e.g. 613-555-1234)":
    "Escriba un número de teléfono válido (p. ej., 613-555-1234)",
  "Enter how many adults are in your household":
    "Escriba cuántos adultos hay en su hogar",
  "Enter an email address or a phone number so we can reach you":
    "Escriba un correo electrónico o un número de teléfono para que podamos comunicarnos con usted",
  "The request failed. Check your connection and try again.":
    "La solicitud falló. Revise su conexión e inténtelo de nuevo.",
  "The request failed.": "La solicitud falló.",
  "Please sign in again.": "Inicie sesión de nuevo.",
};

const ar: Dict = {
  "The check was not completed. Please try again.":
    "لم تكتمل عملية التحقق. يُرجى المحاولة مرة أخرى.",
  "Important: at your first service date, every member of your household must show ID that includes their address.":
    "مهم: في أول موعد خدمة لكم، يجب على كل فرد من أفراد أسرتكم إبراز هوية تتضمن عنوانه.",
  "Book an appointment": "حجز موعد",
  Language: "اللغة",
  "Do you have a household ID?": "هل لديكم رقم تعريف للأسرة؟",
  "If you have used our food bank before, we gave you a short ID. You can find it on your confirmation email.":
    "إذا سبق أن استخدمتم بنك الطعام لدينا، فقد زودناكم برقم تعريف قصير. يمكنكم العثور عليه في رسالة التأكيد الإلكترونية.",
  "Yes, I have an ID": "نعم، لدي رقم تعريف",
  "No, I am new here": "لا، أنا جديد هنا",
  "Your household ID": "رقم تعريف أسرتكم",
  "Checking…": "جارٍ التحقق…",
  Continue: "متابعة",
  Back: "رجوع",
  Done: "تم",
  "Enter your ID.": "أدخلوا رقم التعريف.",
  "Your next appointment": "موعدكم القادم",
  "You can book an appointment on or after {date}.":
    "يمكنكم حجز موعد ابتداءً من {date}.",
  "You can book an appointment now.": "يمكنكم حجز موعد الآن.",
  "Available appointments": "المواعيد المتاحة",
  "There are no appointments available for you right now. Please check back soon.":
    "لا توجد مواعيد متاحة لكم حاليًا. يُرجى المحاولة مرة أخرى قريبًا.",
  "Your appointment is confirmed by our team. You will get a confirmation letter once it is.":
    "سيقوم فريقنا بتأكيد موعدكم. ستصلكم رسالة تأكيد عند ذلك.",
  "Your appointments so far": "مواعيدكم حتى الآن",
  "No appointments yet.": "لا توجد مواعيد بعد.",
  "Waiting for confirmation": "بانتظار التأكيد",
  Confirmed: "مؤكد",
  Completed: "مكتمل",
  Missed: "فائت",
  Cancelled: "ملغى",
  "Your appointment request was sent.": "تم إرسال طلب الموعد.",
  "{day} at {time}": "{day} الساعة {time}",
  "It is waiting for our team to confirm it. You will get a confirmation letter when they do.":
    "الطلب بانتظار تأكيد فريقنا. ستصلكم رسالة تأكيد عند ذلك.",
  "Your sign-up is still waiting for our team to approve it. We will contact you soon.":
    "تسجيلكم ما زال بانتظار موافقة فريقنا. سنتواصل معكم قريبًا.",
  "This household cannot book online right now. Please contact us for help.":
    "لا يمكن لهذه الأسرة الحجز عبر الإنترنت حاليًا. يُرجى التواصل معنا للمساعدة.",
  "Thank you. We got your information.": "شكرًا لكم. استلمنا معلوماتكم.",
  "Our team will review it and contact you. Once you are approved, you will get a household ID and can book your appointment here.":
    "سيراجعها فريقنا ويتواصل معكم. بعد الموافقة، ستحصلون على رقم تعريف للأسرة ويمكنكم حجز موعدكم هنا.",
  "Tell us about your household": "أخبرونا عن أسرتكم",
  "First name": "الاسم الأول",
  "Last name": "اسم العائلة",
  "Street address": "عنوان الشارع",
  City: "المدينة",
  "Postal code": "الرمز البريدي",
  "Email address": "البريد الإلكتروني",
  "Phone number": "رقم الهاتف",
  "Please give an email address or a phone number, so we can reach you.":
    "يُرجى إدخال بريد إلكتروني أو رقم هاتف حتى نتمكن من التواصل معكم.",
  "Adults in the household": "عدد البالغين في الأسرة",
  "Children in the household": "عدد الأطفال في الأسرة",
  "Dietary restrictions": "القيود الغذائية",
  Vegetarian: "نباتي",
  Vegan: "نباتي صرف",
  Halal: "حلال",
  Kosher: "كوشر",
  "Gluten-free": "خالٍ من الغلوتين",
  "Dairy-free": "خالٍ من الألبان",
  "Anything else we should know?": "هل هناك شيء آخر يجب أن نعرفه؟",
  Send: "إرسال",
  "Sending…": "جارٍ الإرسال…",
  "We could not find that ID. Please check it and try again.":
    "لم نتمكن من العثور على رقم التعريف هذا. يُرجى التحقق منه والمحاولة مرة أخرى.",
  "Too many tries. Please wait a few minutes and try again, or contact us.":
    "محاولات كثيرة جدًا. يُرجى الانتظار بضع دقائق ثم المحاولة مرة أخرى، أو التواصل معنا.",
  "This household cannot book online right now. Please contact us.":
    "لا يمكن لهذه الأسرة الحجز عبر الإنترنت حاليًا. يُرجى التواصل معنا.",
  "Choose an appointment.": "اختاروا موعدًا.",
  "That appointment is no longer available. Please choose another.":
    "هذا الموعد لم يعد متاحًا. يُرجى اختيار موعد آخر.",
  "Sorry, that appointment was just taken. Please choose another.":
    "عذرًا، تم حجز هذا الموعد للتو. يُرجى اختيار موعد آخر.",
  "You are not able to book that date yet.":
    "لا يمكنكم حجز هذا التاريخ بعد.",
  "You already have an appointment on that day.":
    "لديكم موعد بالفعل في هذا اليوم.",
  "That appointment may have just been taken. Please try again.":
    "ربما تم حجز هذا الموعد للتو. يُرجى المحاولة مرة أخرى.",
  "Something went wrong. Please try again.":
    "حدث خطأ ما. يُرجى المحاولة مرة أخرى.",
  "Something went wrong. Please try again, or contact us.":
    "حدث خطأ ما. يُرجى المحاولة مرة أخرى أو التواصل معنا.",
  "Enter your first name": "أدخلوا الاسم الأول",
  "Enter your last name": "أدخلوا اسم العائلة",
  "Enter your street address": "أدخلوا عنوان الشارع",
  "Enter your city": "أدخلوا المدينة",
  "Enter a valid postal code (e.g. K1A 0B1)":
    "أدخلوا رمزًا بريديًا صحيحًا (مثال: K1A 0B1)",
  "Enter a valid email address": "أدخلوا بريدًا إلكترونيًا صحيحًا",
  "Enter a valid phone number (e.g. 613-555-1234)":
    "أدخلوا رقم هاتف صحيحًا (مثال: 613-555-1234)",
  "Enter how many adults are in your household":
    "أدخلوا عدد البالغين في أسرتكم",
  "Enter an email address or a phone number so we can reach you":
    "أدخلوا بريدًا إلكترونيًا أو رقم هاتف حتى نتمكن من التواصل معكم",
  "The request failed. Check your connection and try again.":
    "فشل الطلب. تحققوا من اتصالكم وحاولوا مرة أخرى.",
  "The request failed.": "فشل الطلب.",
  "Please sign in again.": "يُرجى تسجيل الدخول مرة أخرى.",
};

const dictionaries: Record<Lang, Dict> = { en: {}, fr, es, ar };

/** A translate function for one language. `{name}` in a string is replaced from `params`. */
export function makeT(lang: Lang) {
  const dict = dictionaries[lang] ?? {};
  return (text: string, params?: Record<string, string>) => {
    let out = dict[text] ?? text;
    if (params)
      for (const [k, v] of Object.entries(params))
        out = out.replaceAll(`{${k}}`, v);
    return out;
  };
}

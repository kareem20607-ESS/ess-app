/* إعدادات تطبيق ESS. القيم دي عامّة بطبيعتها ومفيهاش أي سر:
   CLIENT_ID = معرّف دخول جوجل (مشروع Google Cloud «ESS App» — منفصل عن البديوي)
   API_URL = رابط سكريبت ESS_API بعد النشر · WRITE_URL = نفس الرابط.
   وهما فاضيين التطبيق بيشتغل ببيانات عيّنة من غير دخول، وكل اللي بيتسجّل بيتحفظ على الجهاز بس.
   PREVIEW = true في نسخة العرض بس: من غير عامل خدمة ومن غير زر التثبيت. */
window.ESS_CONFIG = {
  CLIENT_ID: '1056725226044-sa1oso1svf0ro3vuamvr1mijg1sf00hm.apps.googleusercontent.com',
  API_URL: 'https://script.google.com/macros/s/AKfycbx9yJOGZArMcsz1uADhJXEECLiss79qrdPfxJjARygBw6IV6xv5iH_zRxZGWXipz9HdAQ/exec',
  WRITE_URL: 'https://script.google.com/macros/s/AKfycbx9yJOGZArMcsz1uADhJXEECLiss79qrdPfxJjARygBw6IV6xv5iH_zRxZGWXipz9HdAQ/exec',
  PREVIEW: false,
  BUILD: '2026-12-06.1'
};

const STEPS = [
  ['اكتب الفكرة', 'من الرئيسية اكتب موضوع، أو الصق سكريبت، أو ارفع ملف مضغوط فيه السكريبت والصور.'],
  ['ChatGPT أو Gemini', 'التطبيق بيكتبلك برومبت جاهز. انسخه والصقه هناك (مجانًا)، وانسخ الرد وارجع الصقه.'],
  ['راجع الستوري بورد', 'كل مشهد بيظهر بالرسم والكلام. عدّل الشخصيات والأدوات والكتابة من لوحة الخصائص.'],
  ['صور المشاهد (اختياري)', 'من تبويب "المشهد" انسخ برومبت الصورة، ولّدها في ChatGPT أو Gemini، وارفعها.'],
  ['الصوت', 'اختار صوت عربي مجاني جاهز، أو انسخ النص وولّد الصوت برّه وارفع ملف واحد والتطبيق يقسّمه.'],
  ['صدّر', 'دوس تصدير، واختار المكان. الفيديو بيطلع MP4 ومعاه ملف ترجمة SRT.'],
];

export function Help() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-8 py-10">
        <h1 className="font-display text-2xl font-bold">إزاي تعمل فيديو في 6 خطوات</h1>
        <ol className="mt-8 space-y-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex gap-4 rounded-xl border border-line bg-card p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand font-display font-bold text-brand-ink">{i + 1}</span>
              <div><div className="font-semibold">{t}</div><p className="mt-1 text-sm leading-7 text-muted">{d}</p></div>
            </li>
          ))}
        </ol>
        <div className="mt-8 rounded-xl border border-line bg-card p-4 text-sm leading-7 text-muted">
          <div className="mb-1 font-semibold text-fg">اختصارات</div>
          مسافة: تشغيل/إيقاف · Ctrl+Z: تراجع · Ctrl+Y: إعادة · اسحب المشاهد عشان ترتّبها
        </div>
      </div>
    </div>
  );
}

// Shared script for the study pages: top bar, kz/ru switch, theme, KaTeX, self-check quizzes, progress.
// Chapter list lives here so the contents page and prev/next links stay in sync.

const SECTIONS = [
  { kz: "Бастауыш: математика негіздері", ru: "Старт: основы математики", chapters: ["00"], base: true },
  { kz: "Функция, оның қасиеттері және графигі", ru: "Функция, её свойства и график", chapters: ["01"] },
  { kz: "Тригонометриялық функциялар", ru: "Тригонометрические функции", chapters: ["02", "03", "04"] },
  { kz: "Көпмүшелер", ru: "Многочлены", chapters: ["05"] },
  { kz: "Дәреже мен түбір. Дәрежелік функция", ru: "Степень и корень. Степенная функция", chapters: ["06", "07"] },
  { kz: "Көрсеткіштік және логарифмдік функциялар", ru: "Показательная и логарифмическая функции", chapters: ["08", "09"] },
  { kz: "Туынды және оның қолданылуы", ru: "Производная и её применение", chapters: ["10", "11"] },
  { kz: "Алғашқы функция және интеграл", ru: "Первообразная и интеграл", chapters: ["12", "13"] },
  { kz: "Комплекс сандар", ru: "Комплексные числа", chapters: ["14"] },
  { kz: "Дифференциалдық теңдеулер", ru: "Дифференциальные уравнения", chapters: ["15", "16"] },
  { kz: "Айналу денелері және олардың элементтері", ru: "Тела вращения и их элементы", chapters: ["17", "18"] },
  { kz: "Денелер көлемдері", ru: "Объёмы тел", chapters: ["19", "20"] },
];

// Titles follow the official НЦТ specification wording (subtopics 01–20); "00" is our own warm-up chapter.
const CHAPTERS = {
  "00": { grade: null, kz: "Математика негіздері: бөлшек, дәреже, түбір, теңдеу, бұрыш", ru: "Основы математики: дроби, степени, корни, уравнения, углы" },
  "01": { grade: 10, kz: "Бөлшек-сызықтық функция", ru: "Дробно-линейная функция" },
  "02": { grade: 10, kz: "Кері тригонометриялық функциялары бар қарапайым теңдеулер", ru: "Простейшие уравнения с обратными тригонометрическими функциями" },
  "03": { grade: 10, kz: "Қарапайым тригонометриялық теңдеулер", ru: "Простейшие тригонометрические уравнения" },
  "04": { grade: 10, kz: "Тригонометриялық теңсіздіктерді шешу", ru: "Решение тригонометрических неравенств" },
  "05": { grade: 10, kz: "Бірнеше айнымалысы бар көпмүшелер. Біртекті және симметриялы көпмүшелер", ru: "Многочлены от нескольких переменных. Однородные и симметрические многочлены" },
  "06": { grade: 11, kz: "n-ші дәрежелі түбір және оның қасиеттері", ru: "Корень n-й степени и его свойства" },
  "07": { grade: 11, kz: "Иррационал өрнектерді түрлендіру", ru: "Преобразование иррациональных выражений" },
  "08": { grade: 11, kz: "Көрсеткіштік функция, оның қасиеттері және графигі", ru: "Показательная функция, её свойства и график" },
  "09": { grade: 11, kz: "Логарифмдік функция, оның қасиеттері және графигі", ru: "Логарифмическая функция, её свойства и график" },
  "10": { grade: 10, kz: "Туындының анықтамасы. Туындыны табу ережелері", ru: "Определение производной. Правила нахождения производной" },
  "11": { grade: 10, kz: "Функция графигіне жүргізілген жанаманың теңдеуі", ru: "Уравнение касательной к графику функции" },
  "12": { grade: 11, kz: "Алғашқы функция және анықталмаған интеграл", ru: "Первообразная и неопределённый интеграл" },
  "13": { grade: 11, kz: "Нақты көрсеткішті дәрежелік және көрсеткіштік функциялардың интегралдары", ru: "Интегралы степенной (с действительным показателем) и показательной функций" },
  "14": { grade: 11, kz: "Жорамал сандар. Комплекс санның анықтамасы", ru: "Мнимые числа. Определение комплексного числа" },
  "15": { grade: 11, kz: "Айнымалылары ажыратылатын бірінші ретті дифференциалдық теңдеулер", ru: "Дифференциальные уравнения первого порядка с разделяющимися переменными" },
  "16": { grade: 11, kz: "Екінші ретті тұрақты коэффициентті біртекті сызықтық дифференциалдық теңдеулер", ru: "Однородные линейные дифференциальные уравнения второго порядка с постоянными коэффициентами" },
  "17": { grade: 11, kz: "Цилиндр және оның элементтері. Жазбасы, бүйір және толық беті", ru: "Цилиндр и его элементы. Развёртка, боковая и полная поверхность" },
  "18": { grade: 11, kz: "Конус және оның элементтері. Жазбасы, бүйір және толық беті", ru: "Конус и его элементы. Развёртка, боковая и полная поверхность" },
  "19": { grade: 11, kz: "Призма көлемі. Пирамида және қиық пирамида көлемдері", ru: "Объём призмы. Объёмы пирамиды и усечённой пирамиды" },
  "20": { grade: 11, kz: "Цилиндр көлемі. Конус және қиық конус көлемдері", ru: "Объём цилиндра. Объёмы конуса и усечённого конуса" },
};
const ORDER = Object.keys(CHAPTERS);

// YouTube lessons per chapter, two in each language (all checked to exist and allow embedding).
const VIDEOS = {
  "00": {
    kz: [{ id: "ta33yWRn3z4", title: "ДӘРЕЖЕ | 15 минутта түсініп шық! | 1-бөлім", channel: "Margo ағай | Физик Эксперт", len: "15:43" }, { id: "obv29a-rJEg", title: "МАТЕМАТИКА 0-ДЕН БАСТАП|| ҰБТ-ҒА ДАЙЫНДЫҚ МЕЙРАМБЕК АҒАЙ ||ҰБТ-2026", channel: "FM ONLINE", len: "1:49:29" }],
    ru: [{ id: "ZJToBXBNeU8", title: "ДРОБИ С НУЛЯ · ВСЕ ВИДЫ ДРОБЕЙ · МАТЕМАТИКА АЛГЕБРА · 5 КЛАСС · УРОК по МАТЕМАТИКЕ", channel: "I CAN SCHOOL МАТЕМАТИКА АЛГЕБРА", len: "4:18" }, { id: "-73fNIIRIYc", title: "Как разобраться в корнях ? Квадратный корень 8 класс | Математика TutorOnline", channel: "TutorOnline - ОГЭ и ЕГЭ, уроки для школьников", len: "7:45" }],
  },
  "01": {
    kz: [{ id: "uHoLs98M0zU", title: "Бөлшек-сызықтық функция | Функция | 10 сынып", channel: "THINK", len: "10:09" }, { id: "CBgoc2DcMc4", title: "9-11- сабақ. 10-сынып. Алгебра. Бөлшек сызықтық функция. Келесбаев Жақсылық", channel: "mat logika", len: "27:38" }],
    ru: [{ id: "yndBYM7mkCE", title: "Дробно-линейная функция. 10 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "11:56" }, { id: "eG4y5PDu1PY", title: "Дробно-линейная функция и ее график. Пример и решение", channel: "Штерн - Школа Точных Наук", len: "16:03" }],
  },
  "02": {
    kz: [{ id: "cEeQNwh_DNQ", title: "10-сынып.Алгебра.Арксинус,арккосинус, арктангенс, арккотангенс Есептер шығару. Рахимов Н.Т", channel: "mat logika", len: "27:53" }, { id: "oP9OVSTSx18", title: "Арксинус, арккосинус, арктангенс, арккотангенс. 10-сынып Алгебра", channel: "Жанагул Авелова", len: "19:35" }],
    ru: [{ id: "zppkazOy5y8", title: "ТРИГОНОМЕТРИЯ ЗА 10 МИНУТ — Arcsin, Arccos, Arctg, Arcсtg // Обратные тригонометрические функции", channel: "INTENSIVKURS - Учебный Центр для Школьников", len: "13:44" }, { id: "oQR3VtKkTOE", title: "Арк-функции. Простейшие тригонометрические уравнения | Осторожно, спойлер! | Борис Трушин !", channel: "Борис Трушин", len: "28:47" }],
  },
  "03": {
    kz: [{ id: "dzeKkzT3_7g", title: "10-сынып.Алгебра. Қарапайым тригонометриялық теңдеулер. Рахимов Нуркен Темірбекұлы.", channel: "mat logika", len: "29:24" }, { id: "-zSvQCVNW0k", title: "Тригонометриялық теңдеулер. 10 сынып.", channel: "MEKTEП OnLine MATEMATИKA", len: "11:40" }],
    ru: [{ id: "rLVNwpjrhXY", title: "Простейшие тригонометрические уравнения. y=sinx. 1 часть. 10 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "14:15" }, { id: "iMsHO2RZ4S4", title: "Простейшие тригонометрические уравнения. y=cosx. 1 часть. 10 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "10:09" }],
  },
  "04": {
    kz: [{ id: "BapwaChrEqs", title: "Тригонометриялық теңсіздіктер. 10 сынып.", channel: "MEKTEП OnLine MATEMATИKA", len: "9:58" }, { id: "pLrPJqn99j4", title: "10-сынып. Тригонометриялық теңсіздіктер. Рахимов Нуркен Темірбекұлы", channel: "mat logika", len: "35:01" }],
    ru: [{ id: "LC_YffTAY5M", title: "Решение тригонометрических неравенств. Часть 1. 10 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "19:36" }, { id: "ncHJh92HPuI", title: "Как решать тригонометрические неравенства?", channel: "Valery Volkov", len: "23:16" }],
  },
  "05": {
    kz: [{ id: "pElcELXfdkg", title: "Бірнеше айнымалысы бар көпмүшелер және олардың стандарт түрі. Біртекті және симметриялы көпмүшелер.", channel: "SFEK Education", len: "7:16" }, { id: "w9LkwhbC2Mg", title: "Симметриялы көпмушелер", channel: "Online Matematika", len: "7:09" }],
    ru: [{ id: "IO-ECB0cXjU", title: "Многочлены. 10 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "9:46" }, { id: "Uafxu_93oMs", title: "10 кл Симметрические многочлены", channel: "RepetitorKazMath", len: "8:09" }],
  },
  "06": {
    kz: [{ id: "Fof74LLXwvo", title: "n-ші дәрежелі түбір және оның қасиеттері. 11 сынып.", channel: "MEKTEП OnLine MATEMATИKA", len: "12:03" }, { id: "B8jvFgE6aGI", title: "n-ші дәрежелі түбір және оның қасиеттері", channel: "Math Made Easy", len: "9:45" }],
    ru: [{ id: "Z2Wr2VYu52U", title: "Корень n-ой степени из действительного числа и его свойства. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "10:30" }, { id: "SSqyoKUHDaA", title: "11 класс, 6 урок, Свойства корня n-й степени", channel: "Видеокурсы DA VINCI", len: "7:19" }],
  },
  "07": {
    kz: [{ id: "ceW8KEtVFRM", title: "Иррационал өрнектерді түрлендіру", channel: "Даулет Алиаскаров", len: "14:57" }, { id: "jTTT4yJA-Qg", title: "Иррационал өрнектерді түрлендіру 11 сынып Алгебра", channel: "Жанагул Авелова", len: "16:05" }],
    ru: [{ id: "9HmuXfwY0LA", title: "Преобразование иррациональных выражений. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "12:20" }, { id: "8_TTshWVlHk", title: "Преобразование выражений, содержащих квадратные корни. Избавление от иррациональности. 8 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "15:50" }],
  },
  "08": {
    kz: [{ id: "JSg4FX89k_g", title: "Көрсеткіштік функция және оның қасиеттері. 11 сынып.", channel: "MEKTEП OnLine MATEMATИKA", len: "9:53" }, { id: "ppAFbeeXlQU", title: "Көрсеткіштік функция, оның қасиеттері және графигі", channel: "Даулет Алиаскаров", len: "13:44" }],
    ru: [{ id: "x-SM3Rp8bww", title: "Показательная функция. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "13:58" }, { id: "WcX8-X6Ry50", title: "11 класс, 11 урок, Показательная функция, её свойства и график", channel: "Видеокурсы DA VINCI", len: "3:39" }],
  },
  "09": {
    kz: [{ id: "DruVqsC1gk0", title: "Логарифмдік функция, оның қасиеттері және графигі. 11 сынып.", channel: "MEKTEП OnLine MATEMATИKA", len: "10:54" }, { id: "uoe8jlU6mWk", title: "Логарифмдік функция, оның қасиеттері және графигі", channel: "Даулет Алиаскаров", len: "13:42" }],
    ru: [{ id: "_zexTfbABi8", title: "Логарифмическая функция, ее свойства и график. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "12:28" }, { id: "6YjsFYcPusc", title: "11 класс, 15 урок, Логарифмическая функция, её свойства и график", channel: "Видеокурсы DA VINCI", len: "5:26" }],
  },
  "10": {
    kz: [{ id: "JENr9T8TcDU", title: "10-сынып.Алгебра.Туындының анықтамасы.Туынды табу ережелері. Рахимов Нуркен Темірбекұлы", channel: "mat logika", len: "42:04" }, { id: "2ZPonxhNXPU", title: "Туындыны табу ережелері | Алгебра және анализ бастамалары | 10 сынып | Туынды", channel: "THINK", len: "7:31" }],
    ru: [{ id: "41N_DxMfJdo", title: "Производная функции. 10 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "15:12" }, { id: "NPSsEFpjOI8", title: "Вычисление производных. 10 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "15:34" }],
  },
  "11": {
    kz: [{ id: "vgmnJua8a_w", title: "10-сынып.Алгебра.Туындының физикалық және геометриялық мағынасы.Жанаманың теңдеуі. Рахимов Нуркен", channel: "mat logika", len: "40:59" }, { id: "IrL2zTF5f98", title: "10-сынып. Функция графигіне жүргізілген жанама теңдеуі", channel: "Альбина Саматовна", len: "4:29" }],
    ru: [{ id: "Flz6Klrisww", title: "10 класс, 43 урок, Уравнение касательной к графику функции", channel: "Видеокурсы DA VINCI", len: "4:57" }, { id: "R6nTvkVl8XE", title: "Уравнение касательной в точке. Практическая часть. 1ч. 10 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "8:19" }],
  },
  "12": {
    kz: [{ id: "MQ0u4VEYiM4", title: "Анықталмаған интеграл. 11 сынып.", channel: "MEKTEП OnLine MATEMATИKA", len: "7:24" }, { id: "oOxjW2gZYW0", title: "Интеграл, алғашқы функция, өте қарапайым түсіндіру!", channel: "Динара Кайратовна", len: "18:14" }],
    ru: [{ id: "EFoRZIn1RRg", title: "11 класс, 20 урок, Первообразная и неопределённый интеграл", channel: "Видеокурсы DA VINCI", len: "14:44" }, { id: "_yqDP_EtM50", title: "Первообразная. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "6:54" }],
  },
  "13": {
    kz: [{ id: "zPXOhpRJSBA", title: "Көрсеткіштік және логарифмдік функциялардың туындысы мен интегралы. 1 бөлім. 11 сынып.", channel: "MEKTEП OnLine MATEMATИKA", len: "10:57" }, { id: "T00MShvsiIA", title: "Нақты көрсеткіштік дәрежелі және көрсеткіштік функциялардың интегралы", channel: "КГУ Аграрный колледж имени Галыма Жарылгапова", len: "15:02" }],
    ru: [{ id: "vxdnAu1VyRc", title: "Производная и интеграл степенной функции с действительным показателем. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "10:59" }, { id: "C29ka-UG5iQ", title: "Первообразная показательной и логарифмической функций. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "10:28" }],
  },
  "14": {
    kz: [{ id: "TpAfOaQXhLg", title: "Жорамал сандар. Комплекс санның анықтамасы", channel: "Math Made Easy", len: "6:39" }, { id: "jrTmCIETt5w", title: "1 сабақ. Жорамал сандар. Комплекс санның анықтамасы. 11 сынып. Алгебра.", channel: "Гульжайна Арыстанова", len: "4:24" }],
    ru: [{ id: "PSTZzpL11mM", title: "Комплексные числа. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "10:08" }, { id: "KDllaPIcJcQ", title: "КОМПЛЕКСНЫЕ ЧИСЛА ДЛЯ ЧАЙНИКОВ ЗА 7 МИНУТ", channel: "Профильная Математика", len: "7:02" }],
  },
  "15": {
    kz: [{ id: "EyD_rBGnhuA", title: "Дифференциалдық теңдеулер, 2 сабақ, Айнымалылары ажыратылатын дифференциал теңдеулер", channel: "Видеокурсы DA VINCI", len: "17:46" }, { id: "NuvTwlJ1VzQ", title: "Дифференциалдық теңдеулер. Айнымалылары ажыратылатын бірінші ретті теңдеулер. Ақжол Князов", channel: "AKZHOL KNYAZOV", len: "28:11" }],
    ru: [{ id: "fQ0cPa1mltk", title: "Дифференциальные уравнения с разделяющими переменными. 11 класс.", channel: "MEKTEП OnLine MATEMATИKA", len: "16:33" }, { id: "8iiW_6LGU5E", title: "Дифференциальные уравнения, 2 урок, Дифференциальные уравнения с разделяющимися переменными", channel: "Видеокурсы DA VINCI", len: "12:42" }],
  },
  "16": {
    kz: [{ id: "uNihWbNjPUs", title: "Дифференциалдық теңдеулер, 8 сабақ, 2-ретті коэффициенттері тұрақты сызықты дифференциал теңдеулер", channel: "Видеокурсы DA VINCI", len: "21:22" }, { id: "QgaMUHyjW2w", title: "Екінші ретті тұрақты коэффициентті біртекті сызықтық дифференциалдық теңдеулер. Ақжол Князов", channel: "AKZHOL KNYAZOV", len: "36:19" }],
    ru: [{ id: "2UVlMo4O750", title: "Линейное однородное дифференциальное уравнение 2-го порядка с постоянными коэффициентами.", channel: "MEKTEП OnLine MATEMATИKA", len: "10:16" }, { id: "YbBBTtVhX_o", title: "15. Линейные однородные дифференциальные уравнения второго порядка с постоянными коэффициентами", channel: "N Eliseeva", len: "14:07" }],
  },
  "17": {
    kz: [{ id: "QdnkCBxhSDk", title: "Цилиндрдің жазбасы, бүйір және толық бетінің аудандары", channel: "Derbisov Dulat", len: "15:40" }, { id: "WsTOJNd9aO8", title: "Цилиндр.", channel: "МЕКТЕП OnLine ГЕОМЕТРИЯ", len: "5:23" }],
    ru: [{ id: "wSuhVAPUMBU", title: "Цилиндр. 11 класс.", channel: "МЕКТЕП OnLine ГЕОМЕТРИЯ", len: "10:01" }, { id: "ORRjt6O38d4", title: "ГЕОМЕТРИЯ 11 класс: Цилиндр. Площадь поверхности", channel: "OnliSkill - видеоуроки с 5 по 11 класс", len: "7:21" }],
  },
  "18": {
    kz: [{ id: "-4BbdhvUKIg", title: "Конус және оның элементтері. Конустың жазбасы, толық және бүйір бетінің аудандары.", channel: "Нилуфар Курбанбаева", len: "4:06" }, { id: "jXyRPFmXYEM", title: "Конустың жазбасы, бүйір беті", channel: "Салтанат Канапьянова", len: "2:57" }],
    ru: [{ id: "pAhjranY-yg", title: "Конус. 11 класс.", channel: "МЕКТЕП OnLine ГЕОМЕТРИЯ", len: "8:19" }, { id: "hP2erTLly7k", title: "11 класс, 17 урок, Площадь поверхности конуса", channel: "Видеокурсы DA VINCI", len: "5:30" }],
  },
  "19": {
    kz: [{ id: "r6Gztx7W0zw", title: "11 сынып, 35 сабақ, Пирамиданың көлемі", channel: "Видеокурсы DA VINCI", len: "7:35" }, { id: "8i6Rjn1H1rQ", title: "Қиық пирамида. 11 сынып.", channel: "МЕКТЕП OnLine ГЕОМЕТРИЯ", len: "7:18" }],
    ru: [{ id: "rSfWgzlpy40", title: "Объем пирамиды. Практическая часть. 11 класс.", channel: "МЕКТЕП OnLine ГЕОМЕТРИЯ", len: "10:31" }, { id: "adqxhNZlnHM", title: "Усеченная пирамида - 10 класс геометрия", channel: "Математика - это просто", len: "4:19" }],
  },
  "20": {
    kz: [{ id: "l7carokabmk", title: "11 сынып, 32 сабақ, Цилиндр көлемі", channel: "Видеокурсы DA VINCI", len: "8:42" }, { id: "S4jW_nG7AyA", title: "Математика. Цилиндр,конус,қиық конус көлемдері. ЖГК", channel: "Perizat Nygyzbaeva", len: "5:44" }],
    ru: [{ id: "84kn4cXY2GA", title: "Усеченный конус. 11 класс.", channel: "МЕКТЕП OnLine ГЕОМЕТРИЯ", len: "6:11" }, { id: "oDzaYetjw04", title: "ЦИЛИНДР // КОНУС // ШАР", channel: "Простая математика", len: "3:43" }],
  },
};

const UI = {
  kz: { book: "ҰБТ: Математика", contents: "Мазмұны", chapter: "Тақырып", grade: "сынып", spec: "Спецификация тақырыпшасы", base: "бастауыш", prev: "Алдыңғы", next: "Келесі",
        score: "Дұрыс жауап", reset: "Қайтадан", theme: "Түсті ауыстыру" },
  ru: { book: "ЕНТ: Математика", contents: "Содержание", chapter: "Тема", grade: "класс", spec: "Подтема спецификации", base: "основы", prev: "Предыдущая", next: "Следующая",
        score: "Верных ответов", reset: "Заново", theme: "Сменить тему" },
};

const ICONS = {
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  sigma: '<path d="M18 4H6l6 8-6 8h12"/>',
  flag: '<path d="M4 22V4"/><path d="M4 4h12l-2 4 2 4H4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  play: '<circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } },
};

// Applied before the body renders, so the page never flashes in the wrong language or theme.
const root = document.documentElement;
// ?lang=ru / ?theme=dark in the link wins, so a teacher can share a page in a given language.
const params = new URLSearchParams(location.search);
const urlLang = params.get("lang");
if (urlLang === "kz" || urlLang === "ru") store.set("study.lang", urlLang);
const urlTheme = params.get("theme");
if (urlTheme === "light" || urlTheme === "dark") store.set("study.theme", urlTheme);
root.dataset.lang = urlLang === "kz" || urlLang === "ru" ? urlLang : store.get("study.lang") || "kz";
const savedTheme = urlTheme === "light" || urlTheme === "dark" ? urlTheme : store.get("study.theme");
if (savedTheme) root.dataset.theme = savedTheme;

const lang = () => root.dataset.lang;

function buildTopbar(depth) {
  const up = depth ? "../" : "";
  const bar = document.createElement("header");
  bar.className = "topbar";
  bar.innerHTML = `<div class="topbar-inner">
    <a class="brand" href="${up}index.html">${icon("book")}<span class="kz">${UI.kz.book}</span><span class="ru">${UI.ru.book}</span></a>
    <div class="spacer"></div>
    <div class="seg" role="group" aria-label="Тіл / Язык">
      <button data-set-lang="kz">ҚАЗ</button><button data-set-lang="ru">РУС</button>
    </div>
    <button class="icon-btn" data-theme-toggle></button>
  </div>`;
  document.body.prepend(bar);

  const syncButtons = () => {
    bar.querySelectorAll("[data-set-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setLang === lang())));
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const toggle = bar.querySelector("[data-theme-toggle]");
    toggle.innerHTML = icon(dark ? "sun" : "moon");
    toggle.title = UI[lang()].theme;
    document.documentElement.lang = lang() === "kz" ? "kk" : "ru";
  };
  bar.addEventListener("click", (e) => {
    const langBtn = e.target.closest("[data-set-lang]");
    if (langBtn) {
      root.dataset.lang = langBtn.dataset.setLang;
      store.set("study.lang", root.dataset.lang);
    }
    if (e.target.closest("[data-theme-toggle]")) {
      const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      root.dataset.theme = dark ? "light" : "dark";
      store.set("study.theme", root.dataset.theme);
    }
    syncButtons();
  });
  syncButtons();
}

const gradeLabel = (c) => c.grade
  ? `${c.grade} <span class="kz">${UI.kz.grade}</span><span class="ru">${UI.ru.grade}</span>`
  : both({ kz: UI.kz.base, ru: UI.ru.base });

const both = (obj) => `<span class="kz">${obj.kz}</span><span class="ru">${obj.ru}</span>`;

function progress(id) {
  const raw = store.get("study.math." + id);
  return raw ? JSON.parse(raw) : null;
}

function buildContents() {
  const host = document.getElementById("contents");
  if (!host) return;
  host.innerHTML = SECTIONS.map((s, i) => `
    <div class="toc-section">${i}. ${both(s)}</div>
    <ul class="toc">${s.chapters.map((id) => {
      const c = CHAPTERS[id];
      const p = progress(id);
      const status = !p ? "" : p.correct === p.total ? "passed" : "started";
      return `<li><a href="math/${id}.html"><span class="n">${id}</span><span class="t">${both(c)}</span>
        <span class="grade">${gradeLabel(c)}</span>
        <span class="status ${status}"></span></a></li>`;
    }).join("")}</ul>`).join("");
}

function buildChapterChrome() {
  const id = document.body.dataset.chapter;
  if (!id) return;
  const c = CHAPTERS[id];
  const head = document.createElement("div");
  const spec = c.grade ? `${both({ kz: UI.kz.spec, ru: UI.ru.spec })} ${id} · ` : "";
  head.innerHTML = `<div class="eyebrow">${spec}${gradeLabel(c)}</div><h1>${both(c)}</h1>`;
  document.querySelector("main").prepend(head);
  document.title = `${id}. ${c.kz} — ${UI.kz.book}`;

  const i = ORDER.indexOf(id);
  const link = (otherId, cls, label) => otherId
    ? `<a class="${cls}" href="${otherId}.html"><small>${both({ kz: UI.kz[label], ru: UI.ru[label] })}</small>${otherId}. ${both(CHAPTERS[otherId])}</a>`
    : `<span style="flex:1"></span>`;
  const pager = document.createElement("nav");
  pager.className = "pager";
  pager.innerHTML = link(ORDER[i - 1], "prev", "prev") + link(ORDER[i + 1], "next", "next");
  document.querySelector("main").append(pager);

  // Section headings get an icon by their data-icon attribute.
  document.querySelectorAll("h2[data-icon]").forEach((h) => h.insertAdjacentHTML("afterbegin", icon(h.dataset.icon)));
  document.querySelectorAll(".note .title").forEach((t) => t.insertAdjacentHTML("afterbegin", icon("alert")));
}

// Video section goes right after the plain-words part (chapter 00: before the practice), so a student
// can watch the lesson before the formulas. The current language's videos come first.
const VIDEO_UI = {
  kz: { title: "Видеосабақтар", kz: "Қазақ тілінде", ru: "Орыс тілінде", hint: "YouTube-тағы сабақтар. Алдымен видеоны көр, сосын формулаларды дәптерге жаз." },
  ru: { title: "Видеоуроки", kz: "На казахском", ru: "На русском", hint: "Уроки с YouTube. Сначала посмотри видео, потом выпиши формулы в тетрадь." },
};
function buildVideos() {
  const id = document.body.dataset.chapter;
  const set = VIDEOS[id];
  if (!set) return;
  const card = (v) => `<a class="video" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener" data-video="${v.id}">
      <span class="thumb"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" loading="lazy">${icon("play")}
        ${v.len ? `<span class="len">${v.len}</span>` : ""}</span>
      <span class="v-title">${v.title}</span><span class="v-channel">${v.channel}</span></a>`;
  const group = (l) => `<div class="video-group v-${l}">
      <h3>${both({ kz: VIDEO_UI.kz[l], ru: VIDEO_UI.ru[l] })}</h3>
      <div class="video-grid">${set[l].map(card).join("")}</div></div>`;
  const section = document.createElement("section");
  section.className = "videos";
  section.innerHTML = `<h2 data-icon="play">${both({ kz: VIDEO_UI.kz.title, ru: VIDEO_UI.ru.title })}</h2>
    <p class="refs">${both({ kz: VIDEO_UI.kz.hint, ru: VIDEO_UI.ru.hint })}</p>${group("kz")}${group("ru")}`;
  const before = document.querySelector('main h2[data-icon="bulb"]') || document.querySelector('main h2[data-icon="target"]');
  if (before) before.before(section); else document.querySelector("main").append(section);

  // YouTube refuses to play embeds on pages opened as local files, so there the link just opens YouTube.
  if (!location.protocol.startsWith("http")) return;
  section.addEventListener("click", (e) => {
    const a = e.target.closest("[data-video]");
    if (!a || a.querySelector("iframe")) return;
    e.preventDefault();
    a.querySelector(".thumb").innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${a.dataset.video}?autoplay=1&rel=0"
      title="YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  });
}

// The chapter test (5) drives the green "passed" mark; the bank (6) is extra practice with its own score.
function buildQuizzes() {
  const id = document.body.dataset.chapter;
  const all = [...document.querySelectorAll(".q")];
  const main = all.filter((q) => !q.closest(".quiz-bank"));
  const bank = all.filter((q) => q.closest(".quiz-bank"));
  if (main.length) setupQuiz(main, id);
  if (bank.length) setupQuiz(bank, null);
}

function setupQuiz(questions, progressId) {
  const letters = "ABCDEF";
  let correct = 0, answered = 0;

  const score = document.createElement("div");
  score.className = "score";
  const renderScore = () => {
    score.innerHTML = `<span>${both({ kz: UI.kz.score, ru: UI.ru.score })}: <b>${correct} / ${questions.length}</b></span>
      <button type="button">${both({ kz: UI.kz.reset, ru: UI.ru.reset })}</button>`;
  };
  renderScore();
  score.addEventListener("click", (e) => { if (e.target.closest("button")) location.reload(); });
  questions[questions.length - 1].after(score);

  questions.forEach((q, qi) => {
    const answer = letters.indexOf(q.dataset.answer);
    const head = q.querySelector(".q-text");
    head.outerHTML = `<div class="q-head"><span class="q-num">${qi + 1}.</span><div>${head.innerHTML}</div></div>`;
    const items = [...q.querySelectorAll(".opts li")];
    items.forEach((li, oi) => {
      li.innerHTML = `<button type="button"><b>${letters[oi]})</b><span>${li.innerHTML}</span></button>`;
    });
    q.querySelector(".opts").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn || q.classList.contains("done")) return;
      const picked = items.findIndex((li) => li.contains(btn));
      q.classList.add("done");
      items[answer].querySelector("button").classList.add("correct");
      if (picked !== answer) btn.classList.add("wrong");
      else correct++;
      answered++;
      renderScore();
      if (answered === questions.length && progressId) {
        const best = progress(progressId);
        if (!best || correct >= best.correct) store.set("study.math." + progressId, JSON.stringify({ correct, total: questions.length }));
      }
    });
  });
}

// <figure data-plot='{"box":[x0,x1,y0,y1],"fns":["2+7/(x-3)"],"vx":[3],"hy":[2],"labels":[[x,y,"text"]],"points":[[x,y]]}'>
// draws a function graph in SVG; expressions are plain JavaScript in x (Math.* available as sin, cos, ...).
const PLOT_COLORS = ["var(--accent)", "var(--bad)", "var(--ok)", "var(--warn)"];
let plotId = 0;
function buildPlots() {
  document.querySelectorAll("figure[data-plot]").forEach((fig) => {
    const cfg = JSON.parse(fig.dataset.plot);
    const [x0, x1, y0, y1] = cfg.box;
    const W = 360, H = Math.round(W * (cfg.ratio || 0.72));
    const sx = (x) => ((x - x0) / (x1 - x0)) * W;
    const sy = (y) => H - ((y - y0) / (y1 - y0)) * H;
    const id = "clip" + plotId++;
    const parts = [`<defs><clipPath id="${id}"><rect width="${W}" height="${H}"/></clipPath></defs>`];

    const step = cfg.step || 1;
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step)
      parts.push(`<line x1="${sx(x)}" y1="0" x2="${sx(x)}" y2="${H}" stroke="var(--border)" stroke-width="1"/>`);
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step)
      parts.push(`<line x1="0" y1="${sy(y)}" x2="${W}" y2="${sy(y)}" stroke="var(--border)" stroke-width="1"/>`);
    parts.push(`<line x1="0" y1="${sy(0)}" x2="${W}" y2="${sy(0)}" stroke="currentColor" stroke-width="1.3"/>`);
    parts.push(`<line x1="${sx(0)}" y1="0" x2="${sx(0)}" y2="${H}" stroke="currentColor" stroke-width="1.3"/>`);
    parts.push(`<text x="${W - 10}" y="${sy(0) - 6}" font-size="13" fill="currentColor">x</text>`);
    parts.push(`<text x="${sx(0) + 6}" y="12" font-size="13" fill="currentColor">y</text>`);
    parts.push(`<text x="${sx(0) - 12}" y="${sy(0) + 14}" font-size="12" fill="currentColor">0</text>`);
    (cfg.ticks || []).forEach(([axis, v, label]) => {
      if (axis === "x") parts.push(`<line x1="${sx(v)}" y1="${sy(0) - 4}" x2="${sx(v)}" y2="${sy(0) + 4}" stroke="currentColor"/><text x="${sx(v)}" y="${sy(0) + 17}" font-size="12" text-anchor="middle" fill="currentColor">${label}</text>`);
      else parts.push(`<line x1="${sx(0) - 4}" y1="${sy(v)}" x2="${sx(0) + 4}" y2="${sy(v)}" stroke="currentColor"/><text x="${sx(0) - 7}" y="${sy(v) + 4}" font-size="12" text-anchor="end" fill="currentColor">${label}</text>`);
    });

    (cfg.vx || []).forEach((x) => parts.push(`<line x1="${sx(x)}" y1="0" x2="${sx(x)}" y2="${H}" stroke="var(--muted)" stroke-dasharray="5 4" stroke-width="1.3"/>`));
    (cfg.hy || []).forEach((y) => parts.push(`<line x1="0" y1="${sy(y)}" x2="${W}" y2="${sy(y)}" stroke="var(--muted)" stroke-dasharray="5 4" stroke-width="1.3"/>`));

    const { sin, cos, tan, sqrt, log, exp, abs, PI, pow, cbrt, atan, asin, acos, log2, log10 } = Math;
    cfg.fns.forEach((expr, i) => {
      const f = new Function("sin", "cos", "tan", "sqrt", "log", "exp", "abs", "PI", "pow", "cbrt", "atan", "asin", "acos", "log2", "log10", "x", `return ${expr};`);
      let d = "", pen = false, prevY = null;
      const n = 600;
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n;
        const y = f(sin, cos, tan, sqrt, log, exp, abs, PI, pow, cbrt, atan, asin, acos, log2, log10, x);
        const far = !isFinite(y) || y > y1 + (y1 - y0) || y < y0 - (y1 - y0);
        const jump = prevY !== null && Math.abs(y - prevY) > (y1 - y0);
        if (far || jump) { pen = false; prevY = far ? null : y; if (far) continue; }
        d += `${pen ? "L" : "M"}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`;
        pen = true; prevY = y;
      }
      parts.push(`<path d="${d}" fill="none" stroke="${PLOT_COLORS[i % PLOT_COLORS.length]}" stroke-width="2.4" clip-path="url(#${id})"/>`);
    });
    (cfg.points || []).forEach(([x, y]) => parts.push(`<circle cx="${sx(x)}" cy="${sy(y)}" r="4" fill="var(--accent)"/>`));
    (cfg.labels || []).forEach(([x, y, text, color]) => parts.push(`<text x="${sx(x)}" y="${sy(y)}" font-size="13" fill="${color !== undefined ? PLOT_COLORS[color] : "currentColor"}">${text}</text>`));

    fig.insertAdjacentHTML("afterbegin", `<svg viewBox="-24 -8 ${W + 40} ${H + 30}" width="${W + 40}" role="img">${parts.join("")}</svg>`);
  });
}

// <div class="solution"><ol class="sol-steps"><li>…</li></ol><div class="sol-answer">…</div></div>
// starts hidden; the button reveals one step per click so a student can stop and try the rest alone.
const SOL_UI = {
  kz: { show: "Шешу жолын көру", steps: "қадам", next: "Келесі қадам", all: "Барлығын көрсету", hide: "Жасыру" },
  ru: { show: "Решение по шагам", steps: "шаг.", next: "Следующий шаг", all: "Показать всё", hide: "Скрыть" },
};
const solLabel = (key) => both({ kz: SOL_UI.kz[key], ru: SOL_UI.ru[key] });
function buildSolutions() {
  document.querySelectorAll(".solution").forEach((sol) => {
    const steps = [...sol.querySelectorAll(".sol-steps > li")];
    const answer = sol.querySelector(".sol-answer");
    let shown = 0;
    const bar = document.createElement("div");
    bar.className = "sol-bar";
    sol.prepend(bar);
    const render = () => {
      steps.forEach((li, i) => li.classList.toggle("hidden", i >= shown));
      sol.querySelector(".sol-steps").classList.toggle("hidden", shown === 0);
      if (answer) answer.classList.toggle("hidden", shown < steps.length);
      if (shown === 0) {
        bar.innerHTML = `<button type="button" data-act="next" class="primary">${icon("pen")}${solLabel("show")} <small>(${steps.length} ${solLabel("steps")})</small></button>`;
      } else if (shown < steps.length) {
        bar.innerHTML = `<button type="button" data-act="next" class="primary">${solLabel("next")} (${shown + 1}/${steps.length})</button>
          <button type="button" data-act="all">${solLabel("all")}</button><button type="button" data-act="hide">${solLabel("hide")}</button>`;
      } else {
        bar.innerHTML = `<button type="button" data-act="hide">${solLabel("hide")}</button>`;
      }
      // Bar sits above the steps until something is shown, then moves below them.
      if (shown === 0) sol.prepend(bar); else sol.append(bar);
    };
    bar.addEventListener("click", (e) => {
      const act = e.target.closest("button")?.dataset.act;
      if (act === "next") shown++;
      if (act === "all") shown = steps.length;
      if (act === "hide") shown = 0;
      render();
    });
    render();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  buildTopbar(document.body.dataset.chapter ? 1 : 0);
  buildContents();
  buildVideos();
  buildChapterChrome();
  buildPlots();
  buildSolutions();
  buildQuizzes();
  if (window.renderMathInElement) {
    renderMathInElement(document.body, {
      delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }],
      throwOnError: false,
    });
  }
});

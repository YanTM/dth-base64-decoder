import type { ToolPageContent } from "./tool-page-content";
import type { ToolGuide } from "./tool-how-to-content";

export const base64ImageToolId = "base64-to-image" as const;
export const base64ImageMetadata = {
  en: { h1: "Base64 to Image", title: "Base64 to Image — Local Preview & Download | Dev.Tooling Hub", description: "Decode Base64 or an image Data URI locally. Preview PNG, JPEG, GIF or WebP, inspect format, dimensions and bytes, then download the original image or copy its Data URI." },
  ru: { h1: "Base64 в картинку", title: "Base64 в картинку — просмотр и скачивание | Dev.Tooling Hub", description: "Преобразуйте Base64 или Data URI в изображение локально. Проверьте PNG, JPEG, GIF или WebP, размеры и байты; скачайте исходную картинку или скопируйте Data URI." },
  hi: { h1: "Base64 से इमेज", title: "Base64 से इमेज — स्थानीय प्रीव्यू और डाउनलोड | Dev.Tooling Hub", description: "Base64 या इमेज Data URI को स्थानीय रूप से डिकोड करें। PNG, JPEG, GIF या WebP का प्रीव्यू, आकार और बाइट देखें; मूल इमेज डाउनलोड करें या Data URI कॉपी करें।" },
} as const;

export const base64ImagePageContent: Record<"en" | "ru" | "hi", ToolPageContent> = {
  en: {
    whatItDoes: "Turn Base64 text or an image Data URI into a local image preview. The tool checks the decoded file signature and asks the browser to decode the image before showing its format, dimensions and byte size. PNG, JPEG, GIF and WebP are supported; SVG and other active content are rejected. Changing the preview background does not change the image. Export preserves the original image bytes rather than resizing, optimizing or removing metadata.",
    steps: ["Paste Base64 text or an image Data URI, or load the small example without starting a conversion.", "Choose a preview background if useful; this affects the display only.", "Use Decode image after the input controls. Review the actual preview, image type, dimensions and byte size.", "Download the original image or copy a normalized image Data URI once the current result is ready."],
    examples: [
      { title: "Inspect an embedded image", description: "Paste a data:image/png;base64,… value from a test fixture. Decode it, check the PNG preview and dimensions, then download the same image bytes. A URL such as https://example.com/image.png is not Base64 input and is never fetched." },
      { title: "Check a raw Base64 payload", description: "Paste only the encoded image bytes without a Data URI prefix. The tool identifies a supported raster format from its file signature and verifies browser decoding; arbitrary Base64 text is not automatically an image." },
      { title: "View transparency without editing the file", description: "Switch between checkerboard, light and dark preview backgrounds to see transparent areas. The choice changes neither pixels nor the downloaded bytes. Supported GIF, WebP or PNG files may animate in the browser." },
    ],
    commonErrors: [
      "The input is empty, has invalid Base64, or uses a malformed or unsupported Data URI. Use standard padded Base64; URL-safe Base64 is unsupported. Paste image data rather than a remote URL or HTML element.",
      "The decoded signature is not PNG, JPEG, GIF or WebP, a declared Data URI type disagrees with the image, or the browser cannot decode the file. SVG is deliberately unsupported.",
      "The input, decoded file, dimensions, pixel count or processing time exceeds a visible limit. Use a smaller image; Base64 decoding is not image compression.",
      "Editing the input invalidates the old preview and export. Finish a fresh decode before copying or downloading the new data.",
      "A valid preview is not a security scan, proof of ownership or a metadata scrub. Original metadata is retained, and animated formats can animate.",
    ],
    aiWorkflow: "For a decoding mismatch, use a small synthetic image, the displayed format and dimensions, and the categorical error. Inspect the source before sharing it. The tool does not upload the image, call an AI service or fetch a remote URL.",
    faqs: [
      { question: "How do I convert Base64 to an image?", answer: "Paste raw Base64 or an image Data URI and use Decode image. After the browser successfully decodes a supported raster file, inspect the preview and choose Download image." },
      { question: "Which image formats are supported?", answer: "PNG, JPEG, GIF and WebP, subject to browser decoding and the displayed size limits. SVG and other image types are rejected. A Base64 string containing ordinary text is not a supported image." },
      { question: "Does the download change image quality or remove metadata?", answer: "No. It exports the original decoded bytes. There is no resizing, recompression or metadata removal. Animations in GIF, WebP or PNG remain part of the original file." },
      { question: "Can I copy the image as a Data URI?", answer: "Yes. Copy Data URI copies a normalized image Data URI for the current decoded result. Clipboard success is shown after browser confirmation; a download request does not prove that the browser saved the file." },
      { question: "Is Base64 encryption, and is this a safety check?", answer: "Base64 is an encoding. A successful image decode only confirms the supported file can be interpreted by this browser; it is not a malware or content safety scan. The image is processed locally without an upload." },
    ],
    related: ["image-to-base64", "url-decoder"],
  },
  ru: {
    whatItDoes: "Получите локальный предпросмотр изображения из текста Base64 или Data URI. Инструмент проверяет сигнатуру декодированного файла и успешное чтение изображения браузером, затем показывает формат, размеры и объём в байтах. Поддерживаются PNG, JPEG, GIF и WebP; SVG и другое активное содержимое отклоняются. Фон предпросмотра влияет только на отображение. При экспорте сохраняются исходные байты: без изменения размера, оптимизации и удаления метаданных.",
    steps: ["Вставьте Base64 или Data URI изображения либо загрузите небольшой пример без автоматического запуска.", "При необходимости выберите фон предпросмотра: он не меняет файл.", "После всех полей нажмите «Показать изображение». Проверьте предпросмотр, формат, размеры и объём в байтах.", "Когда текущий результат готов, скачайте исходное изображение или скопируйте нормализованный Data URI."],
    examples: [
      { title: "Проверьте встроенное изображение", description: "Вставьте значение data:image/png;base64,… из тестовых данных. Декодируйте его, проверьте PNG и размеры, затем скачайте те же байты. Адрес https://example.com/image.png не является Base64 и не загружается инструментом." },
      { title: "Откройте Base64 без префикса", description: "Вставьте только закодированные байты изображения. Формат определяется по сигнатуре и проверяется декодированием в браузере; произвольная строка Base64 не обязательно содержит картинку." },
      { title: "Рассмотрите прозрачность без изменения файла", description: "Переключите шахматный, светлый или тёмный фон, чтобы увидеть прозрачные области. Пиксели и скачиваемые байты не меняются. GIF, WebP и PNG могут воспроизводить анимацию в браузере." },
    ],
    commonErrors: [
      "Пустой ввод, неверный Base64 или неподдерживаемый Data URI. Нужен стандартный Base64 с завершающими знаками =, если они требуются; вариант URL-safe не поддерживается. Вставляйте сами данные, а не ссылку или HTML-элемент.",
      "Сигнатура не соответствует PNG, JPEG, GIF или WebP; указанный тип Data URI расходится с файлом либо браузер не может его прочитать. SVG намеренно не поддерживается.",
      "Превышен видимый лимит ввода, файла, размеров, числа пикселей или времени обработки. Возьмите меньшее изображение: декодирование Base64 не сжимает картинку.",
      "Изменение ввода отменяет старый предпросмотр и экспорт. Сначала заново декодируйте текущие данные.",
      "Предпросмотр не является проверкой безопасности, авторских прав или очисткой метаданных. Исходные метаданные сохраняются, а анимированные форматы могут воспроизводиться.",
    ],
    aiWorkflow: "Для разбора ошибки используйте небольшое искусственное изображение, показанные формат и размеры и категорию ошибки. Перед передачей данных кому-либо проверьте их. Инструмент не загружает изображение на сервер, не обращается к ИИ и не открывает удалённые ссылки.",
    faqs: [
      { question: "Как преобразовать Base64 в картинку?", answer: "Вставьте Base64 без префикса или Data URI и нажмите «Показать изображение». После успешного декодирования поддерживаемого файла проверьте предпросмотр и выберите «Скачать изображение»." },
      { question: "Какие форматы изображений поддерживаются?", answer: "PNG, JPEG, GIF и WebP в пределах указанных лимитов и возможностей браузера. SVG и другие форматы отклоняются. Обычный текст, закодированный в Base64, не становится изображением." },
      { question: "Меняется ли качество и удаляются ли метаданные?", answer: "Нет. Скачиваются исходные декодированные байты, без изменения размера, повторного сжатия и удаления метаданных. Анимация GIF, WebP и PNG остаётся частью исходного файла." },
      { question: "Можно скопировать изображение как Data URI?", answer: "Да. Кнопка «Копировать Data URI» копирует нормализованный Data URI текущего результата. Успех подтверждается браузером; запрос скачивания сам по себе не доказывает сохранение файла." },
      { question: "Base64 — это шифрование? Проверяется ли безопасность файла?", answer: "Base64 — кодировка. Успешное декодирование подтверждает лишь возможность прочитать поддерживаемое изображение в этом браузере, а не отсутствие вредоносного содержимого. Обработка происходит локально, без отправки файла." },
    ],
    related: ["image-to-base64", "url-decoder"],
  },
  hi: {
    whatItDoes: "Base64 टेक्स्ट या इमेज Data URI से स्थानीय इमेज प्रीव्यू बनाएँ। टूल डिकोड की गई फ़ाइल का सिग्नेचर जाँचता है और ब्राउज़र द्वारा इमेज पढ़े जाने के बाद उसका फ़ॉर्मैट, आकार और बाइट दिखाता है। PNG, JPEG, GIF और WebP समर्थित हैं; SVG और अन्य सक्रिय सामग्री स्वीकार नहीं होती। प्रीव्यू का बैकग्राउंड बदलने से इमेज नहीं बदलती। निर्यात में मूल बाइट रहते हैं; आकार बदलना, ऑप्टिमाइज़ करना या मेटाडेटा हटाना शामिल नहीं है।",
    steps: ["Base64 या इमेज Data URI पेस्ट करें, या छोटा उदाहरण लोड करें; उदाहरण अपने आप डिकोड नहीं होता।", "ज़रूरत हो तो प्रीव्यू का बैकग्राउंड चुनें; इससे केवल प्रदर्शन बदलता है।", "सभी इनपुट के बाद ‘इमेज डिकोड करें’ दबाएँ। असली प्रीव्यू, फ़ॉर्मैट, आकार और बाइट देखें।", "वर्तमान परिणाम तैयार होने पर मूल इमेज डाउनलोड करें या सामान्यीकृत Data URI कॉपी करें।"],
    examples: [
      { title: "एम्बेड की गई इमेज जाँचें", description: "टेस्ट डेटा का data:image/png;base64,… मान पेस्ट करें। डिकोड करके PNG और आकार देखें, फिर वही बाइट डाउनलोड करें। https://example.com/image.png जैसा URL Base64 इनपुट नहीं है और टूल उसे लोड नहीं करता।" },
      { title: "बिना प्रीफ़िक्स वाला Base64 खोलें", description: "केवल इमेज के एन्कोड किए बाइट पेस्ट करें। फ़ॉर्मैट सिग्नेचर से पहचाना जाता है और ब्राउज़र डिकोड करके जाँचता है; हर Base64 स्ट्रिंग इमेज नहीं होती।" },
      { title: "फ़ाइल बदले बिना पारदर्शिता देखें", description: "पारदर्शी हिस्से देखने के लिए चेकबोर्ड, हल्का या गहरा बैकग्राउंड चुनें। पिक्सेल और डाउनलोड किए बाइट नहीं बदलते। GIF, WebP और PNG ब्राउज़र में एनिमेट हो सकते हैं।" },
    ],
    commonErrors: [
      "इनपुट खाली है, Base64 अमान्य है या Data URI का रूप समर्थित नहीं है। सही पैडिंग वाला मानक Base64 लें; URL-safe Base64 समर्थित नहीं है। दूरस्थ URL या HTML एलिमेंट के बजाय इमेज का डेटा पेस्ट करें।",
      "फ़ाइल सिग्नेचर PNG, JPEG, GIF या WebP का नहीं है, Data URI का घोषित प्रकार फ़ाइल से मेल नहीं खाता, या ब्राउज़र इमेज नहीं पढ़ सकता। SVG समर्थित नहीं है।",
      "इनपुट, डिकोड की गई फ़ाइल, आकार, पिक्सेल संख्या या समय की दिखाई गई सीमा पार हो गई है। छोटी इमेज लें; Base64 डिकोड करना इमेज को कंप्रेस करना नहीं है।",
      "इनपुट बदलने पर पुराना प्रीव्यू और निर्यात अमान्य हो जाता है। नई कॉपी या डाउनलोड से पहले वर्तमान डेटा फिर डिकोड करें।",
      "सफल प्रीव्यू सुरक्षा स्कैन, स्वामित्व की पुष्टि या मेटाडेटा सफ़ाई नहीं है। मूल मेटाडेटा बना रहता है और एनिमेटेड फ़ॉर्मैट चल सकते हैं।",
    ],
    aiWorkflow: "डिकोडिंग की समस्या समझाने के लिए छोटी कृत्रिम इमेज, दिखाया गया फ़ॉर्मैट और आकार तथा त्रुटि की श्रेणी इस्तेमाल करें। साझा करने से पहले डेटा देखें। टूल इमेज अपलोड नहीं करता, AI सेवा नहीं बुलाता और दूरस्थ URL नहीं खोलता।",
    faqs: [
      { question: "Base64 को इमेज में कैसे बदलें?", answer: "कच्चा Base64 या इमेज Data URI पेस्ट करके ‘इमेज डिकोड करें’ दबाएँ। ब्राउज़र समर्थित फ़ाइल सफलतापूर्वक पढ़ ले तो प्रीव्यू देखें और ‘इमेज डाउनलोड करें’ चुनें।" },
      { question: "कौन-से इमेज फ़ॉर्मैट समर्थित हैं?", answer: "दिखाई गई सीमाओं और ब्राउज़र की क्षमता के भीतर PNG, JPEG, GIF और WebP। SVG और अन्य फ़ॉर्मैट स्वीकार नहीं होते। Base64 में साधारण टेक्स्ट एन्कोड करने से वह इमेज नहीं बनता।" },
      { question: "क्या गुणवत्ता बदलती है या मेटाडेटा हटता है?", answer: "नहीं। मूल डिकोड किए बाइट निर्यात होते हैं। आकार बदलना, दोबारा कंप्रेस करना या मेटाडेटा हटाना नहीं होता। GIF, WebP और PNG की एनिमेशन मूल फ़ाइल में रहती है।" },
      { question: "क्या इमेज को Data URI के रूप में कॉपी कर सकते हैं?", answer: "हाँ। ‘Data URI कॉपी करें’ वर्तमान परिणाम का सामान्यीकृत इमेज Data URI कॉपी करता है। सफलता ब्राउज़र की पुष्टि के बाद दिखाई जाती है; डाउनलोड माँगने से फ़ाइल सहेजे जाने की पुष्टि नहीं होती।" },
      { question: "क्या Base64 एन्क्रिप्शन है या यह सुरक्षा जाँच है?", answer: "Base64 एक एन्कोडिंग है। सफल डिकोड केवल यह बताता है कि इस ब्राउज़र में समर्थित इमेज पढ़ी जा सकती है; यह मैलवेयर या सामग्री की सुरक्षा जाँच नहीं है। इमेज बिना अपलोड स्थानीय रूप से संसाधित होती है।" },
    ],
    related: ["image-to-base64", "url-decoder"],
  },
};

export const base64ImageHowToContent: Record<"en" | "ru" | "hi", ToolGuide> = {
  en: { intro: "Decode a small image, inspect its actual preview and export the current original bytes when useful.", steps: [
    { id: "input", title: "Paste Base64 image data", text: "Paste raw Base64 or a supported image Data URI. Loading an example only fills the input; no remote URL is fetched.", controls: ["Base64 or image Data URI"], targetId: "input" },
    { id: "options", title: "Choose the preview background", text: "Choose checkerboard, light or dark to see transparency. This view option changes no image bytes and does not start decoding.", controls: ["Preview background"], targetId: "options" },
    { id: "decode", title: "Decode the current image", text: "Use Decode image after all inputs, or Ctrl/Command+Enter. Signature and browser decoding must both succeed before export becomes available.", controls: ["Decode image"], targetId: "run" },
    { id: "result", title: "Inspect the preview and image details", text: "Check the actual image, detected type, dimensions and byte size. A valid preview is not a security scan; metadata remains in the original file.", controls: ["Result"], targetId: "result", unavailableText: "Decode a supported image first to show the current result." },
    { id: "export", title: "Copy the Data URI or request a download", text: "Copy Data URI uses browser clipboard confirmation. Download image requests the original decoded bytes; check the browser to confirm the file was saved.", controls: ["Copy Data URI", "Download image"], targetId: "export", unavailableText: "Finish a valid current decode to enable export." },
  ], success: "You inspected the current supported raster image and can export its original bytes or normalized Data URI." },
  ru: { intro: "Декодируйте небольшое изображение, проверьте предпросмотр и при необходимости экспортируйте текущие исходные байты.", steps: [
    { id: "input", title: "Вставьте данные изображения Base64", text: "Вставьте Base64 или Data URI поддерживаемого изображения. Загрузка примера только заполняет поле; удалённые ссылки не открываются.", controls: ["Base64 или Data URI изображения"], targetId: "input" },
    { id: "options", title: "Выберите фон предпросмотра", text: "Шахматный, светлый или тёмный фон помогает увидеть прозрачность. Настройка не меняет байты и не запускает декодирование.", controls: ["Фон предпросмотра"], targetId: "options" },
    { id: "decode", title: "Декодируйте текущее изображение", text: "После всех полей нажмите «Показать изображение» или Ctrl/Command+Enter. Экспорт включится после проверки сигнатуры и успешного чтения картинки браузером.", controls: ["Показать изображение"], targetId: "run" },
    { id: "result", title: "Проверьте предпросмотр и сведения", text: "Посмотрите изображение, определённый формат, размеры и объём в байтах. Предпросмотр не является проверкой безопасности; метаданные сохраняются.", controls: ["Результат"], targetId: "result", unavailableText: "Сначала декодируйте поддерживаемое изображение, чтобы появился текущий результат." },
    { id: "export", title: "Скопируйте Data URI или запросите скачивание", text: "Копирование подтверждает браузер. «Скачать изображение» запрашивает файл с исходными декодированными байтами; проверьте его сохранение в браузере.", controls: ["Копировать Data URI", "Скачать изображение"], targetId: "export", unavailableText: "Сначала завершите успешное декодирование текущих данных." },
  ], success: "Вы проверили текущее растровое изображение и можете экспортировать его исходные байты или нормализованный Data URI." },
  hi: { intro: "छोटी इमेज डिकोड करें, असली प्रीव्यू देखें और ज़रूरत होने पर वर्तमान मूल बाइट निर्यात करें।", steps: [
    { id: "input", title: "Base64 इमेज डेटा पेस्ट करें", text: "कच्चा Base64 या समर्थित इमेज Data URI पेस्ट करें। उदाहरण केवल इनपुट भरता है; दूरस्थ URL लोड नहीं होता।", controls: ["Base64 या इमेज Data URI"], targetId: "input" },
    { id: "options", title: "प्रीव्यू का बैकग्राउंड चुनें", text: "पारदर्शिता देखने के लिए चेकबोर्ड, हल्का या गहरा बैकग्राउंड चुनें। इससे इमेज के बाइट नहीं बदलते और डिकोडिंग नहीं चलती।", controls: ["प्रीव्यू का बैकग्राउंड"], targetId: "options" },
    { id: "decode", title: "वर्तमान इमेज डिकोड करें", text: "सभी इनपुट के बाद ‘इमेज डिकोड करें’ या Ctrl/Command+Enter इस्तेमाल करें। निर्यात से पहले सिग्नेचर और ब्राउज़र डिकोड दोनों सफल होने चाहिए।", controls: ["इमेज डिकोड करें"], targetId: "run" },
    { id: "result", title: "प्रीव्यू और इमेज की जानकारी देखें", text: "इमेज, पहचाना गया फ़ॉर्मैट, आकार और बाइट देखें। सफल प्रीव्यू सुरक्षा स्कैन नहीं है; मूल मेटाडेटा बना रहता है।", controls: ["परिणाम"], targetId: "result", unavailableText: "वर्तमान परिणाम दिखाने के लिए पहले समर्थित इमेज डिकोड करें।" },
    { id: "export", title: "Data URI कॉपी करें या डाउनलोड माँगें", text: "कॉपी की पुष्टि ब्राउज़र करता है। ‘इमेज डाउनलोड करें’ मूल डिकोड किए बाइट की फ़ाइल माँगता है; ब्राउज़र में उसके सहेजे जाने की जाँच करें।", controls: ["Data URI कॉपी करें", "इमेज डाउनलोड करें"], targetId: "export", unavailableText: "निर्यात सक्षम करने के लिए वर्तमान डेटा सफलतापूर्वक डिकोड करें।" },
  ], success: "आपने वर्तमान समर्थित रास्टर इमेज देख ली है और उसके मूल बाइट या सामान्यीकृत Data URI निर्यात कर सकते हैं।" },
};

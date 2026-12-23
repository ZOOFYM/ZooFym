/* All department texts, course descriptions and staff names. Edit freely. */
window.ZOO_CONTENT = {
  lead: "We study animal life from the single cell to the whole organism. Lectures, quizzes and the weekly timetable are all in one place.",

  about: [
    "The Department of Zoology is part of the Faculty of Science at Fayoum University. It teaches the biology of animals at every scale: how cells are built and organised into tissues, how the major animal groups are classified, and how their bodies work.",
    "Lectures are paired with practical work, where students examine slides and specimens first-hand and learn to record what they see."
  ],

  /* Study programmes of the department. Set active to true or false when a programme opens or closes. */
  programmes: [
    { name: "Zoology", active: false },
    { name: "Zoology and Chemistry", active: true },
    { name: "Chemistry, Entomology and Environmental Health", active: false }
  ],

  /* Current university and faculty leadership. Check these names again when a new decree is announced. */
  leadership: {
    checked: "23 December 2026",
    president: {
      role: "President of Fayoum University", name: "Prof. Mona Hassan Soliman Hassan", arabic: "أ.د. منى حسن سليمان حسن",
      note: "Appointed by presidential decree, announced by the Minister of Higher Education on 1 December 2026. She is the first woman to lead the university.",
      source: "https://www.masrawy.com/news/news_regions/details/2026/12/1/3087472/"
    },
    dean: {
      role: "Dean of the Faculty of Science", name: "Prof. Ashraf Mohamed Mohamed Eissa", arabic: "أ.د. أشرف محمد محمد عيسى",
      note: "Appointed by presidential decree, announced on 20 November 2025.",
      source: "https://www.fayoum.edu.eg/ar/News/Details/319"
    }
  },

  contact: {
    address: "Department of Zoology, Faculty of Science, Fayoum University, Fayoum, Egypt",
    phone: "",   // add the department phone number
    email: "",   // add the department e-mail
    website: "https://www.fayoum.edu.eg/"
  },

  /* In the live site, courses are read from the database (edit them in the portal).
     This list is used in preview mode and if the database cannot be reached. */
  courses: [
    {
      slug: "cell-histology",
      title: "Cell and Animal Tissues",
      code: "Zoo101", level: 1, term: 1, credit_hours: 2,
      accent: "eosin",
      specimen: "tissue",
      summary: "The structure and function of the cell, and how cells are organised into the basic tissues of the animal body.",
      topics: [
        "Cell theory and microscopy",
        "Plasma membrane and transport",
        "Cytoplasmic organelles",
        "Nucleus, chromatin and the cell cycle",
        "Mitosis and meiosis",
        "Histological technique and H&E staining",
        "Epithelial tissue",
        "Connective tissue, cartilage and bone",
        "Muscle tissue",
        "Nervous tissue"
      ]
    },
    {
      slug: "invertebrates-1",
      title: "Invertebrates (1)",
      code: "Zoo102", level: 1, term: 2, credit_hours: 2,
      accent: "alcian",
      specimen: "medusa",
      summary: "The diversity, body plans and classification of invertebrate animals, from protozoans to segmented worms.",
      topics: [
        "Classification and animal body plans",
        "Protozoa",
        "Porifera",
        "Cnidaria and Ctenophora",
        "Platyhelminthes",
        "Nematoda",
        "Annelida"
      ]
    },
    {
      slug: "physiology",
      title: "Animal Physiology (1)",
      code: "Zoo104", level: 1, term: 2, credit_hours: 2,
      accent: "green",
      specimen: "nerve",
      summary: "How the body's organ systems work, and how animals keep their internal environment stable.",
      topics: [
        "Homeostasis",
        "Membrane potential and the nerve impulse",
        "Synapses and muscle contraction",
        "Blood",
        "Heart and circulation",
        "Respiration",
        "Digestion and absorption",
        "Excretion and osmoregulation",
        "Endocrine system"
      ]
    }
  ],

  /* Academic staff, from the list on the university website.
     "ar" is kept so the English spelling can be checked against it. */
  /* id = the person's login ID. Optional: photo: "assets/img/staff/zoo01.jpg" */
  staffProfileBase: "https://fymweb.fayoum.edu.eg/Scien/Zoology/",
  people: [
    { rank: "Professors", members: [
      { id: "zoo01", en: "Afaf Mohamed Mostafa El-Gendy", ar: "عفاف محمد مصطفي الجندي", page: "DrAfafM.aspx" },
      { id: "zoo02", en: "Dayhoum Abdel-Hamid Mansour El-Bassel", ar: "ديهوم عبد الحميد منصور الباسل", page: "DrDayhoum.aspx" },
      { id: "zoo03", en: "Khalid Hussein Hassan Zaghloul", ar: "خالد حسين حسن زغلول", page: "DrKhalid.aspx" },
      { id: "zoo04", en: "Naglaa El-Sayed Refaat Ismail", ar: "نجلاء السيد رفعت إسماعيل", page: "DrNaglaa.aspx" },
      { id: "zoo05", en: "Osama Mohamed Mohamed Sarhan", ar: "أسامة محمد محمد سرحان", page: "DrOsamaM.aspx" },
      { id: "zoo06", en: "Adel Abd El-Hakim Abou El-Ela", ar: "عادل عبد الحكيم أبو العلا", page: "DrAdel.aspx" },
      { id: "zoo07", en: "Azza Ali Said Shaaban", ar: "عزة على سعيد شعبان", page: "DrAzza.aspx" },
      { id: "zoo08", en: "Eraqi Radwan Ragab Khannoon", ar: "عراقى رضوان رجب خنون", page: "DrEraqi.aspx" },
      { id: "zoo09", en: "Abdel-Karim Mohamed Abdel-Latif Mohamed", ar: "عبدالكريم محمد عبداللطيف محمد", page: "DrAbdElkrem.aspx" },
      { id: "zoo10", en: "Samah Mamdouh Mohamed Fathy", ar: "سماح ممدوح محمد فتحى", page: "DrSamahm.aspx" }
    ]},
    { rank: "Assistant Professors", members: [
      { id: "zoo11", en: "Mohamed Farouk Mohamed Zaki", ar: "محمد فاروق محمد زكى", page: "DrMohammedF.aspx" },
      { id: "zoo12", en: "Ragaa Taha Mohamed Ahmed Abdallah", ar: "رجاء طه محمد أحمد عبد الله", page: "DrRagaa.aspx" },
      { id: "zoo13", en: "Kandeel El-Sayed Kandeel Hashem", ar: "قنديل السيد قنديل هاشم", page: "DrKandeel.aspx" },
      { id: "zoo14", en: "Eman Mohamed Mohamed Hussein", ar: "إيمان محمد محمد حسين", page: "DrEman.aspx" },
      { id: "zoo15", en: "Mohamed Wassim Mohamed Khalil", ar: "محمد وسيم محمد خليل", page: "DrMohamed.aspx" },
      { id: "zoo16", en: "Ayman Mostafa Abdel-Aziz", ar: "ايمن مصطفى عبد العزيز", page: "DrAyman.aspx" },
      { id: "zoo17", en: "Ahmed Ali Kandeel", ar: "أحمد علي قنديل", page: "DrAhmedA.aspx" },
      { id: "zoo18", en: "Diaa Fawzi Mohammed Massoud", ar: "ضياء فوزي محمد محمود مسعود", page: "DrDiaa.aspx" },
      { id: "zoo19", en: "Noha Ibrahim Said Salem", ar: "نهى إبراهيم سعيد سالم", page: "drNoha.aspx" },
      { id: "zoo20", en: "Mohamed Salah Mahmoud Mohamed", ar: "محمد صلاح محمود محمد", page: "DrMohammedS.aspx" },
      { id: "zoo21", en: "Heba Ahmed Abdel-Hamid El-Dash", ar: "هبة أحمد عبد الحميد الدش", page: "DrHeba.aspx" }
    ]},
    { rank: "Lecturers", members: [
      { id: "zoo22", en: "Samira Mahmoud Mohamed El-Sayyad", ar: "سميرة محمود محمد الصياد", page: "DrSamira.aspx" },
      { id: "zoo23", en: "Wessam Salem Tawfik Mesbah", ar: "وسام سالم توفيق مصباح", page: "DrWessam.aspx" },
      { id: "zoo24", en: "Maha Hussein Abdel-Rahman Owais", ar: "مها حسين عبدالرحمن عويس", page: "DrMaha.aspx" },
      { id: "zoo25", en: "Marwa Thabet Mohamed Atwa", ar: "مروه ثابت محمد عطوه", page: "DrMarwa.aspx" },
      { id: "zoo26", en: "Mayada Mosaad Gharib Ahmed", ar: "مياده مساعد غريب أحمد", page: "DrMayada.aspx" },
      { id: "zoo27", en: "Sara Samy Barsoum Abdel-Sayed", ar: "سارة سامي برسوم عبد السيد", page: "DrSara.aspx" },
      { id: "zoo28", en: "Heba Mohamed Rabie Mohamed El-Esh", ar: "هبه محمد ربيع محمد العش", page: "DrHebaM.aspx" },
      { id: "zoo29", en: "Mohamed Ahmed Ali Helaly", ar: "محمد احمد على هلالى", page: "DrMohamedA.aspx" },
      { id: "zoo30", en: "Rehab Refaat Mohamed Morsy", ar: "رحاب رفعت محمد مرسى", page: "DrRehab.aspx" }
    ]},
    { rank: "Assistant Lecturers", members: [
      { id: "zoo31", en: "Marwa Essam Abdallah", ar: "مروة عصام عبدالله", page: "MsMarwaE.aspx" },
      { id: "zoo32", en: "Hager Ibrahim Hosny", ar: "هاجر إبراهيم حسني", page: "MsHager.aspx" },
      { id: "zoo33", en: "Rania Sayed Mohamed Derbala", ar: "رانيا سيد محمد دربالة", page: "MsRania.aspx" }
    ]},
    { rank: "Demonstrators", members: [
      { id: "zoo34", en: "Marwa Salah Mohamed Fadl", ar: "مروة صلاح محمد فضل", page: "MsMarwa.aspx" },
      { id: "zoo35", en: "Doha Hussein El-Sayed Hemeida", ar: "ضحى حسين السيد حميدة", page: "MsDoha.aspx" },
      { id: "zoo36", en: "Shaimaa Shaaban Mahfouz Abdel-Aty", ar: "شيماء شعبان محفوظ عبد العاطى", page: "MsShaimaaS.aspx" },
      { id: "zoo37", en: "Shimaa Nasser Abul-Hassan Mostafa", ar: "شيماء ناصر ابو الحسن مصطفى", page: "MsShimaaN.aspx" },
      { id: "zoo38", en: "Eman Ali Ahmed Mohamed", ar: "إيمان على أحمد محمد", page: "MsEmanA.aspx" },
      { id: "zoo39", en: "Heba Mamdouh Kamel Abdel-Meguid", ar: "هبة ممدوح كامل عبد المجيد", page: "MsHebaMm.aspx" },
      { id: "zoo40", en: "Alyaa Ahmed El-Sayed Ahmed", ar: "علياء أحمد السيد أحمد", page: "MsAiaa.aspx" },
      { id: "zoo41", en: "Mahmoud Sayed Gomaa El-Sayed", ar: "محمود سيد جمعة السيد", page: "MrMahmoud.aspx" },
      { id: "zoo42", en: "Zeinab Helal Sawy Attia", ar: "زينب هلال صاوى عطية", page: "MsZainab.aspx" },
      { id: "zoo43", en: "Amira Osama El-Sayed Ahmed", ar: "أميرة أسامة السيد أحمد", page: "MsAmira.aspx" },
      { id: "zoo44", en: "Hoda Mahmoud Ali Abdel-Kawy", ar: "هدي محمود علي عبدالقوي", page: "MsHuda.aspx" },
      { id: "zoo45", en: "Yomna Edris Kilany Mahgoub", ar: "يمنى ادريس كيلاني محجوب", page: "MsYomnaE.aspx" },
      { id: "zoo46", en: "Rotina Moawad El-Sayed Ali Eissa", ar: "روتينا معوض السيد على عيسى" },
      { id: "zoo47", en: "Islam Ahmed Abdel-Rahman Mohamed Ashour", ar: "اسلام احمد عبد الرحمن محمد عاشور" },
      { id: "zoo48", en: "Yomna Hamdy Geneidy Abdel-Kawy Haroun", ar: "يمنى حمدي جنيدي عبد القوى هارون" }
    ]}
  ]
};

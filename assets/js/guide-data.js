/* Student guide: what a student is entitled to and what is expected of them.
   Sources: the Faculty of Science Student Guide 2016-2017 (regulation, articles 1 to 33, and the youth-welfare pages)
   and the programme document of Zoology and Chemistry. Names of officials are in content.js (leadership), not here.
   Block types: p, list, table (head, rows), note, facts (items of [big, small]). */
window.ZOO_GUIDE = {
  basis: "Based on the Faculty of Science Student Guide 2016–2017 and the programme document of Zoology and Chemistry.",
  caution: "Rules change. Where this page and the faculty's current regulation differ, the regulation applies. Check anything that affects a decision with the Student Affairs office.",

  /* the two columns at the top of the page */
  rights: [
    ["A clear study plan", "Every course, its code, hours, credit hours and prerequisites are listed on the Study plan page."],
    ["An academic advisor", "The advisor guides you in your studies, takes your circumstances and abilities into account, and helps you solve problems that get in your way."],
    ["Warnings before you are barred", "Absence is recorded at every lecture and practical. You receive a first and then a final warning in writing before anyone can bar you from an exam."],
    ["A fair hearing for your excuse", "If you cannot reach the attendance limit, or miss an exam, you can submit an excuse to the faculty council. If it is accepted you are not barred, and your real mark counts."],
    ["A second chance in failed courses", "Failing up to two specialty courses does not hold you back. You move up and sit those exams again the following year."],
    ["Time out when you need it", "With an excuse the council accepts, your enrolment can be suspended for up to two academic years."],
    ["A change of track", "Students repeating level 1 can change track. In levels 2 and 3 you can ask the faculty council to approve a change."],
    ["Help with fees and hardship", "The Youth Welfare office can pay part or all of your fees in some cases, give emergency aid and connect you to the solidarity funds of the faculty and the university."],
    ["No forced purchases and no private lessons", "The guide states that no student can be made to buy a book, that private tutoring is prohibited, and that the faculty provides course material in the library."],
    ["Honours for strong results", "You earn the honours rank when your overall grade is at least Very Good in every year and you failed no exam."]
  ],
  duties: [
    ["Attend your lectures and practicals", "Attend at least 75% of the hours of each course. Below that, the faculty council can bar you from its final exam."],
    ["Stay inside the absence limits", "More than 10% of unexcused absence brings a first written warning, and 20% brings the second and final one. Above 25% unexcused absence you can be barred from the final exam."],
    ["Sit every exam", "Missing the written exam means you are counted absent in the whole course, even if you sit its oral or practical part."],
    ["Do your training", "The programme includes applied training after level 3. It cannot be waived, and the degree is not awarded without proof that you completed it."],
    ["Join the field trips", "Students of levels 3 and 4 visit companies, factories and research centres under staff supervision. The Zoology department runs a one-week trip to study animal diversity in different Egyptian environments."],
    ["Finish your graduation project", "Level 4 includes a graduation project (Gps400) over two terms. Single-major research or essays end with an oral discussion."],
    ["Respect the time limits", "You cannot stay more than two academic years in levels 1 to 3. Level 4 allows extra chances only with the council's approval."],
    ["Follow the prerequisites", "Register for a course only after you have passed the courses it requires."]
  ],

  sections: [
    {
      id: "attendance", title: "Attendance and absence",
      blocks: [
        { type: "p", text: "The instructor records your attendance at every lecture and practical session in a register kept for the Student Affairs office." },
        { type: "table", head: ["Situation", "What happens"], rows: [
          ["You attend less than 75% of a course's hours", "The faculty council can bar you from its final exam, unless it accepts your excuse."],
          ["Unexcused absence passes 10% of the course hours", "The instructor tells Student Affairs in writing and you receive the first warning."],
          ["Your unexcused absence reaches 20%", "You receive the second and final warning."],
          ["Unexcused absence passes 25%, and the student affairs committee and the faculty council approve", "You are barred from the final exam of that course."]
        ] },
        { type: "note", text: "Keep medical papers and any other evidence of an excuse, and submit them to Student Affairs quickly." }
      ]
    },
    {
      id: "exams", title: "Exams, marks and grades",
      blocks: [
        { type: "p", text: "Each term ends with final exams. A midterm exam is held in week 8 of the term. A written exam lasts 2 hours, or 3 hours when the course has more than 2 lecture hours a week." },
        { type: "table", head: ["Grade", "Percentage of the marks"], rows: [
          ["Excellent", "85% to 100%"], ["Very good", "75% to less than 85%"], ["Good", "65% to less than 75%"],
          ["Pass", "60% to less than 65%"], ["Weak (fail)", "30% to less than 60%"], ["Very weak (fail)", "Less than 30%"]
        ] },
        { type: "list", items: [
          "The pass mark is 60% in a specialty course, and 50% in English and in the university and faculty requirements.",
          "If you fail a course, or miss it without an excuse the council accepts, your mark for it cannot count above Pass. If you miss it with an accepted excuse, your actual mark counts.",
          "The grade of a year comes from the total marks of its courses in both terms. The cumulative grade is worked out after you pass the final year, from all the years together.",
          "In the programme document, each course is marked out of 100: 60 for the final written exam, 10 for continuous assessment, 10 for the midterm, 15 for the practical exam and 5 for the oral exam. A lecture-only course gives 20 to the midterm and 10 to the oral exam instead, and has no practical exam. The Study plan page shows this table."
        ] }
      ]
    },
    {
      id: "progress", title: "Moving up, repeating and time limits",
      blocks: [
        { type: "list", items: [
          "You move up to the next level when you pass all the courses of both terms, or fail no more than two specialty courses (in any number of university and faculty requirements). You sit the failed exams again the following year.",
          "In level 4, a student who fails no more than two specialty courses sits the exams in September. If you fail again, you repeat the course with the students of the term in which it is taught.",
          "To graduate you must pass every course and complete the required training."
        ] },
        { type: "table", head: ["Level", "How long you may stay", "Extra chances"], rows: [
          ["Level 1", "Two academic years", "None as an external examinee."],
          ["Level 2", "Two academic years", "The faculty council may allow one extra chance to sit the exams as an external examinee, once only."],
          ["Level 3", "Two academic years", "The council may allow two extra chances (two academic years) once the normal chances are used up."],
          ["Level 4", "Per the council's decision", "The council may allow three chances (three academic years). If you have passed more than half of the courses, you may keep sitting the failed ones until you graduate."]
        ] },
        { type: "note", text: "An external examinee sits the exams without attending classes." }
      ]
    },
    {
      id: "changes", title: "Changing track or pausing your studies",
      blocks: [
        { type: "list", items: [
          "Changing track: repeaters in level 1 can move to another track, subject to the conditions of the Supreme Council of Universities for admission to science faculties. In levels 2 and 3 the faculty council can approve a move after taking the opinion of the departments concerned. It may exempt you from exams in courses that match what you already studied. A failed year in the new track counts as a failing chance by the university law.",
          "Suspending your enrolment: the faculty council can suspend it for up to two academic years if you submit an acceptable excuse that stops you from studying regularly. The university council can extend it in case of necessity."
        ] }
      ]
    },
    {
      id: "degree", title: "Degrees and how the study is organised",
      blocks: [
        { type: "p", text: "The faculty has six departments: Mathematics, Physics, Chemistry, Botany, Zoology and Geology. It awards the BSc in two forms: a special degree in one subject (single major) and a general degree in two subjects (double major)." },
        { type: "list", items: [
          "Double majors named in the guide: Mathematics and Physics; Mathematics and Computer Science; Physics and Chemistry; Chemistry and Botany; Chemistry and Zoology; Chemistry and Geology; Chemistry and Biochemistry.",
          "To enrol you need the general secondary certificate or an equivalent, you must meet the admission conditions of the Supreme Council of Universities, and you must be able to study full time.",
          "The study lasts at least four years, in eight terms of 15 weeks each. One credit hour is one lecture hour a week, or one practical session of 2 to 3 hours a week, or one tutorial of 2 hours a week.",
          "In the first year you choose one of three groups of tracks: natural sciences, biological and chemical sciences, or geological and chemical sciences."
        ] },
        { type: "note", text: "The 2016–2017 guide sets the degree at 160 credit hours. The programme document of Zoology and Chemistry lists 133 credit hours in its eight terms plus 3 hours of field training. Ask Student Affairs for the exact total you need to graduate." }
      ]
    },
    {
      id: "training", title: "Training, field trips and the graduation project",
      blocks: [
        { type: "list", items: [
          "Field training: the programme of Zoology and Chemistry includes 8 weeks of applied training after level 3, counted as 3 credit hours. The 2016–2017 guide required at least two weeks in the summer holiday at a research, production or service centre, or in a faculty laboratory. Either way it cannot be waived, and students who miss it train with the next year's students. The degree is awarded only with proof that you passed the training.",
          "Field trips: students of levels 3 and 4 visit companies, factories and research centres with staff. The Zoology department runs a one-week scientific trip to study animal diversity in different Egyptian environments.",
          "Graduation project: Gps400 is registered in both terms of level 4. Single-major students prepare a research or essay in their subject and defend it orally at the end of the term."
        ] }
      ]
    },
    {
      id: "codes", title: "Reading course codes",
      blocks: [
        { type: "list", items: [
          "The letters show the department: Zoo is Zoology, Ent Entomology, Chm Chemistry, Bot Botany, Phy Physics, Mat Mathematics, Com Computer, Uni a university requirement.",
          "The first digit is the level (1 to 4). The number is odd for the first term and even for the second.",
          "Some courses have a prerequisite: the code of a course you must pass first."
        ] },
        { type: "p", text: "Open the Study plan page to see every course of the programme." }
      ]
    },
    {
      id: "support", title: "Student support and activities",
      blocks: [
        { type: "p", text: "The Youth Welfare office supports students in two ways: financial and social help, and student activities." },
        { type: "list", items: [
          "Financial help: aid from the faculty's solidarity fund, help to use the university's central solidarity fund, payment of the full fees in cases that call for it, and grants for emergencies and critical cases.",
          "Meal vouchers: the office issues vouchers for the central restaurant.",
          "Activities: the student union has seven committees. Families and trips; Sports (football, handball, volleyball, basketball, table tennis, arm wrestling, billiards, taekwondo, karate, athletics); Arts (drawing, caricature, handicrafts, sculpture, printing, singing, music, theatre and more); Culture (Qur'an and poetry competitions, story and essay writing, quizzes and seminars); Scouting and public service; Social activity (camps, visits, chess, the ideal student award); Science and technology (inventions, seminars, research, software, electronics).",
          "Talented students are helped to take part at faculty and university level and to join the university's training centres."
        ] }
      ]
    },
    {
      id: "faculty", title: "The faculty: vision, mission and goals",
      blocks: [
        { type: "p", text: "Vision: for the Faculty of Science at Fayoum University to lead in education, scientific research and service to the local, regional and international community." },
        { type: "p", text: "Mission: the faculty is committed to graduating distinguished people in basic and applied sciences who suit the labour market, and highly competent researchers who contribute to research and development, in line with the university's mission, the national standards of quality and accreditation, and the values of society." },
        { type: "list", items: [
          "Offer specialised programmes in the basic and applied sciences that meet national and regional needs.",
          "Prepare specialised graduates in the basic sciences, in line with the country's needs.",
          "Prepare students scientifically to widen their chances of work in companies and institutions.",
          "Give graduates the knowledge and skills they need, according to high academic standards and quality requirements.",
          "Run postgraduate studies and research for diplomas, master's degrees and doctorates, and add to scientific progress and the development of natural resources.",
          "Serve the community and develop the environment through studies, projects, consultancies and professional and industrial activities."
        ] },
        { type: "p", text: "The faculty was founded by presidential decree No. 23 of 1995." }
      ]
    }
  ]
};

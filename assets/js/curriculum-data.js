/* Study plan of the active programme: Zoology and Chemistry (double major), credit-hour system.
   Source: the programme document supplied by the department. Rows are
   [code, title, level, term, theory hours, practical hours, credit hours, prerequisite, kind]
   kind: "core" = compulsory, "elective" = chosen from the list of its pool.
   A prerequisite is shown exactly as printed in the document. */
(function () {
  const core = [
    // Level 1, term 1
    ["Uni101", "English for Science", 1, 1, 2, 0, 2, "", "core"],
    ["Bot101", "Plant Morphology and Anatomy", 1, 1, 2, 3, 3, "", "core"],
    ["Zoo101", "Cell and Animal Tissues", 1, 1, 1, 3, 2, "", "core"],
    ["Chm101", "Inorganic and Physical Chemistry", 1, 1, 2, 3, 3, "", "core"],
    ["Phy103", "General Physics (1)", 1, 1, 1, 3, 2, "", "core"],
    ["Mat101", "General Mathematics", 1, 1, 2, 2, 3, "", "core"],
    // Level 1, term 2
    ["Bot102", "Plant Physiology and Taxonomy", 1, 2, 2, 3, 3, "", "core"],
    ["Zoo102", "Invertebrates (1)", 1, 2, 1, 3, 2, "", "core"],
    ["Zoo104", "Animal Physiology (1)", 1, 2, 1, 3, 2, "", "core"],
    ["Chm102", "Organic Chemistry", 1, 2, 2, 3, 3, "", "core"],
    ["Phy104", "General Physics (2)", 1, 2, 1, 3, 2, "", "core"],
    ["Com104", "Introduction to Computer", 1, 2, 2, 3, 3, "", "core"],
    // Level 2, term 1
    ["Zoo201", "Invertebrates (2)", 2, 1, 1, 3, 2, "Zoo102", "core"],
    ["Ent201", "Insect Morphology", 2, 1, 1, 3, 2, "", "core"],
    ["Chm201", "Organic Chemistry: Aliphatic Bifunctional Compounds", 2, 1, 1, 3, 2, "Chm102", "core"],
    ["Chm207", "Analytical Chemistry", 2, 1, 2, 3, 3, "", "core"],
    ["Uni201", "Information Technology", 2, 1, 1, 3, 2, "", "core"],
    // Level 2, term 2
    ["Zoo202", "Animal Physiology (2)", 2, 2, 1, 3, 2, "Zoo104", "core"],
    ["Zoo204", "Animal Ecology", 2, 2, 1, 3, 2, "", "core"],
    ["Zoo212", "Genetics and Molecular Biology", 2, 2, 1, 3, 2, "Zoo101", "core"],
    ["Chm204", "Aromatic Organic Chemistry", 2, 2, 2, 3, 3, "Chm102", "core"],
    ["Chm216", "Chemistry of the Main-Group Elements", 2, 2, 2, 0, 2, "Chm101", "core"],
    // Level 3, term 1
    ["Zoo301", "Fundamentals of Immunology", 3, 1, 1, 3, 2, "", "core"],
    ["Zoo303", "Animal Physiology (3)", 3, 1, 2, 3, 3, "Zoo202", "core"],
    ["Zoo305", "Protozoology and Parasitology", 3, 1, 1, 3, 2, "Zoo201", "core"],
    ["Chm303", "Instrumental Analysis (1)", 3, 1, 1, 2, 2, "Chm207", "core"],
    ["Chm305", "Chemistry of the d- and f-Block Elements", 3, 1, 2, 0, 2, "Chm203", "core"],
    // Level 3, term 2
    ["Zoo302", "Fundamentals of Histological Technique", 3, 2, 1, 3, 2, "Zoo101", "core"],
    ["Zoo304", "Vertebrates", 3, 2, 1, 3, 2, "", "core"],
    ["Chm302", "Mechanisms of Organic Reactions", 3, 2, 1, 3, 2, "Chm204", "core"],
    ["Chm304", "Instrumental Analysis (2): Chromatographic Separation", 3, 2, 2, 0, 2, "Chm303", "core"],
    ["Chm306", "Coordination Chemistry", 3, 2, 2, 3, 3, "Chm305", "core"],
    // Level 4, term 1
    ["Zoo401", "Oceanography", 4, 1, 1, 3, 2, "Zoo204", "core"],
    ["Zoo403", "Embryology", 4, 1, 2, 3, 3, "Zoo304", "core"],
    ["Chm417", "Molecular Spectroscopy, Nuclear and Radiation Chemistry", 4, 1, 2, 0, 2, "Chm305", "core"],
    ["Chm419", "Electrochemistry, Surface Chemistry and Catalysis", 4, 1, 2, 3, 3, "Chm206", "core"],
    // Level 4, term 2
    ["Zoo402", "Histochemistry", 4, 2, 1, 3, 2, "Zoo302", "core"],
    ["Zoo404", "Comparative Anatomy", 4, 2, 1, 3, 2, "Zoo304", "core"],
    ["Chm406", "Spectra of Organic Compounds", 4, 2, 2, 0, 2, "Chm204", "core"],
    ["Chm420", "Natural Products Chemistry", 4, 2, 1, 2, 2, "Chm401", "core"]
  ];

  const electives = [
    // Level 2, term 1 (zoology)
    ["Zoo207", "Cell Biology", 2, 1, 1, 3, 2, "Zoo101", "Zoology"],
    ["Zoo209", "Biological Analyses", 2, 1, 1, 3, 2, "", "Zoology"],
    ["Zoo211", "Fish Biology", 2, 1, 1, 3, 2, "", "Zoology"],
    ["Zoo213", "Introduction to Neuroscience", 2, 1, 2, 0, 2, "", "Zoology"],
    // Level 2, term 1 (chemistry)
    ["Chm205", "Physical Chemistry (1): Thermodynamics", 2, 1, 2, 0, 2, "Chm101", "Chemistry"],
    ["Chm209", "Photoinorganic Chemistry", 2, 1, 2, 0, 2, "", "Chemistry"],
    ["Chm211", "Organic Chemistry: Fats and Proteins", 2, 1, 2, 0, 2, "Chm102", "Chemistry"],
    ["Chm213", "Materials and Solid-State Chemistry", 2, 1, 2, 0, 2, "Chm203", "Chemistry"],
    // Level 2, term 2 (zoology)
    ["Zoo210", "Animal Biology and Taxonomy", 2, 2, 1, 3, 2, "", "Zoology"],
    ["Zoo214", "Water Birds and Marine Mammals", 2, 2, 2, 0, 2, "", "Zoology"],
    ["Zoo216", "Climate Change and Animals", 2, 2, 1, 3, 2, "", "Zoology"],
    ["Zoo218", "Advanced Histology", 2, 2, 1, 3, 2, "Zoo101", "Zoology"],
    // Level 2, term 2 (chemistry)
    ["Chm210", "Alicyclic Organic Chemistry", 2, 2, 2, 0, 2, "Chm201", "Chemistry"],
    ["Chm212", "Introduction to Green Chemistry", 2, 2, 2, 0, 2, "", "Chemistry"],
    ["Chm218", "Electrolyte Chemistry", 2, 2, 2, 0, 2, "Chm205", "Chemistry"],
    // Level 3, term 1 (zoology)
    ["Zoo309", "Biotechnology", 3, 1, 1, 3, 2, "Zoo212", "Zoology"],
    ["Zoo311", "Toxicology", 3, 1, 1, 3, 2, "Zoo101", "Zoology"],
    ["Zoo317", "Aquatic Environment and Biodiversity", 3, 1, 1, 3, 2, "Zoo204", "Zoology"],
    ["Zoo319", "Water Quality Management", 3, 1, 1, 3, 2, "", "Zoology"],
    ["Zoo321", "Nanotechnology Applications in the Aquatic Environment", 3, 1, 1, 3, 2, "Zoo204", "Zoology"],
    ["Zoo323", "Cytogenetics", 3, 1, 1, 3, 2, "Zoo212", "Zoology"],
    // Level 3, term 1 (chemistry)
    ["Chm301", "Textile and Dye Chemistry", 3, 1, 2, 3, 3, "Chm204", "Chemistry"],
    ["Chm319", "Stereochemistry and Conjugated Compounds", 3, 1, 3, 0, 3, "Chm204", "Chemistry"],
    // Level 3, term 2 (zoology)
    ["Zoo310", "Environmental Pollution", 3, 2, 1, 3, 2, "Zoo204", "Zoology"],
    ["Zoo312", "Experimental Parasitology", 3, 2, 1, 3, 2, "Zoo305", "Zoology"],
    ["Zoo314", "Molecular Immunology", 3, 2, 2, 0, 2, "Zoo307", "Zoology"],
    ["Zoo316", "Fish Parasites", 3, 2, 1, 3, 2, "Zoo305", "Zoology"],
    ["Zoo320", "Advanced Molecular Biology", 3, 2, 1, 3, 2, "Zoo212", "Zoology"],
    ["Zoo322", "Receptor Physiology and Muscle Tissue", 3, 2, 1, 3, 2, "", "Zoology"],
    // Level 3, term 2 (chemistry)
    ["Chm308", "Chemical Kinetics", 3, 2, 2, 3, 3, "", "Chemistry"],
    ["Chm318", "Photo-organic Chemistry and Pericyclic Reactions", 3, 2, 3, 0, 3, "Chm204", "Chemistry"],
    // Level 4, term 1 (zoology)
    ["Zoo409", "Fundamentals of Animal Tissue Culture", 4, 1, 1, 3, 2, "Zoo101", "Zoology"],
    ["Zoo411", "Animal Environmental Physiology", 4, 1, 2, 0, 2, "Zoo204", "Zoology"],
    ["Zoo413", "Bioinformatics", 4, 1, 1, 3, 2, "Zoo309", "Zoology"],
    ["Zoo415", "Immunoinformatics", 4, 1, 1, 3, 2, "Zoo301", "Zoology"],
    ["Zoo417", "Developmental Biology", 4, 1, 1, 3, 2, "", "Zoology"],
    ["Zoo421", "Advanced Neuroscience", 4, 1, 1, 3, 2, "Zoo303", "Zoology"],
    // Level 4, term 1 (chemistry)
    ["Chm411", "Building Materials and Refractories", 4, 1, 2, 0, 2, "", "Chemistry"],
    ["Chm413", "Medicinal Chemistry", 4, 1, 2, 0, 2, "", "Chemistry"],
    ["Chm415", "High Polymers and Industrial Detergents Chemistry", 4, 1, 2, 0, 2, "", "Chemistry"],
    // Level 4, term 2 (zoology)
    ["Zoo406", "Biostatistics", 4, 2, 2, 0, 2, "", "Zoology"],
    ["Zoo408", "Nature Reserves", 4, 2, 1, 3, 2, "Zoo204", "Zoology"],
    ["Zoo410", "Animal Behaviour", 4, 2, 1, 3, 2, "Zoo303", "Zoology"],
    ["Zoo416", "Stem Cell Basics", 4, 2, 1, 3, 2, "Zoo101", "Zoology"],
    ["Zoo418", "Reproductive and Developmental Biotechnology", 4, 2, 1, 3, 2, "Zoo309", "Zoology"],
    ["Zoo420", "Zoonotic Parasitic Diseases", 4, 2, 1, 3, 2, "Zoo305", "Zoology"],
    // Level 4, term 2 (chemistry)
    ["Chm408", "Electrochemical Analysis Methods", 4, 2, 1, 2, 2, "Chm419", "Chemistry"],
    ["Chm412", "Pesticides and Herbicides Chemistry", 4, 2, 2, 0, 2, "", "Chemistry"],
    ["Chm414", "Corrosion Chemistry", 4, 2, 2, 0, 2, "Chm419", "Chemistry"],
    ["Chm416", "Environmental Chemistry", 4, 2, 2, 0, 2, "", "Chemistry"],
    ["Chm418", "Petroleum and Petrochemicals Chemistry", 4, 2, 2, 0, 2, "", "Chemistry"]
  ];

  /* Places in each term that the student fills from an elective list (or with a free choice). */
  const slots = [
    [2, 1, "Zoology elective", 2], [2, 1, "Chemistry elective", 2], [2, 1, "University requirement (elective)", 2],
    [2, 2, "Zoology elective", 2], [2, 2, "Chemistry elective", 2], [2, 2, "University requirement (elective)", 2],
    [3, 1, "Zoology elective", 2], [3, 1, "Chemistry elective", 3], [3, 1, "Free elective", 2],
    [3, 2, "Zoology elective", 2], [3, 2, "Chemistry elective", 3], [3, 2, "Free elective", 2],
    [4, 1, "Zoology elective", 2], [4, 1, "Chemistry elective", 2], [4, 1, "Free elective", 2],
    [4, 2, "Zoology elective (1)", 2], [4, 2, "Zoology elective (2)", 2], [4, 2, "Chemistry elective", 2]
  ];

  /* The graduation project is registered in both terms of level 4. */
  const project = [
    ["Gps400", "Graduation Project (1)", 4, 1, null, null, 1, "", "core"],
    ["Gps400", "Graduation Project (2)", 4, 2, null, null, 2, "", "core"]
  ];

  const DEPT = { Uni: "University requirement", Bot: "Botany", Zoo: "Zoology", Chm: "Chemistry", Phy: "Physics", Mat: "Mathematics",
    Com: "Computer science", Ent: "Entomology", Gps: "Graduation project" };

  const make = (r) => ({
    code: r[0], title: r[1], level: r[2], term: r[3], theory: r[4], practical: r[5], credits: r[6], prereq: r[7],
    kind: r[8] === "core" ? "core" : "elective", pool: r[8] === "core" ? null : r[8],
    dept: DEPT[r[0].slice(0, 3)] || "",
    // lecture-only courses: 60 + 10 + 20 + 10; courses with practical work: 60 + 10 + 10 + 15 + 5
    marks: r[5] ? { theory: 60, coursework: 10, midterm: 10, practical: 15, oral: 5 } : r[4] === null ? null : { theory: 60, coursework: 10, midterm: 20, practical: 0, oral: 10 }
  });

  const all = [...core, ...project, ...electives].map(make);

  window.ZOO_CURRICULUM = {
    programme: "Zoology and Chemistry (double major)",
    system: "Credit hours, four levels, two terms a year",
    fieldTraining: { credits: 3, text: "Applied (field) training of 8 weeks after level 3, counted as 3 credit hours." },
    courses: all,
    slots: slots.map((s) => ({ level: s[0], term: s[1], label: s[2], credits: s[3] })),
    byCode: (code) => all.find((c) => c.code === code),
    /* credit hours of one level and term: listed courses plus the elective places */
    termCredits(level, term) {
      return all.filter((c) => c.kind === "core" && c.level === level && c.term === term).reduce((n, c) => n + c.credits, 0)
        + slots.filter((s) => s[0] === level && s[1] === term).reduce((n, s) => n + s[3], 0);
    },
    /* prerequisite codes printed in the document that are not part of the printed plan */
    unknownPrereqs() {
      const codes = new Set(all.map((c) => c.code));
      return [...new Set(all.map((c) => c.prereq).filter((p) => p && !codes.has(p)))].sort();
    }
  };
})();

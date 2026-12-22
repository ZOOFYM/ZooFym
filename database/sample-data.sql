-- The first three courses. Run once, after schema.sql.
-- Course codes, levels and credit hours can be edited later in the portal (Courses).
insert into public.courses (slug, title, level, accent, specimen, sort, summary, topics) values
  ('cell-histology', 'Cell Biology and Histology', 1, 'eosin', 'tissue', 1,
   'The structure and function of the cell, and how cells are organised into the basic tissues of the animal body.',
   array['Cell theory and microscopy', 'Plasma membrane and transport', 'Cytoplasmic organelles', 'Nucleus, chromatin and the cell cycle', 'Mitosis and meiosis', 'Histological technique and H&E staining', 'Epithelial tissue', 'Connective tissue, cartilage and bone', 'Muscle tissue', 'Nervous tissue']),
  ('invertebrates-1', 'Invertebrates I', null, 'alcian', 'medusa', 2,
   'The diversity, body plans and classification of invertebrate animals, from protozoans to segmented worms.',
   array['Classification and animal body plans', 'Protozoa', 'Porifera', 'Cnidaria and Ctenophora', 'Platyhelminthes', 'Nematoda', 'Annelida']),
  ('physiology', 'Physiology', null, 'green', 'nerve', 3,
   'How the body''s organ systems work, and how animals keep their internal environment stable.',
   array['Homeostasis', 'Membrane potential and the nerve impulse', 'Synapses and muscle contraction', 'Blood', 'Heart and circulation', 'Respiration', 'Digestion and absorption', 'Excretion and osmoregulation', 'Endocrine system'])
on conflict (slug) do nothing;

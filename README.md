# Department of Zoology, Faculty of Science, Fayoum University

Department website with a student, lecturer and admin portal. Accounts are issued by the department (login ID and password); there is no public sign-up. Lectures, quiz questions and staff profiles support pictures. Plain HTML, CSS and JavaScript (no build step), with Supabase for accounts, data and files.

**Setup guide (Arabic): [SETUP-AR.html](SETUP-AR.html)**

## Preview

Open `index.html`. While `assets/js/config.js` is empty the site runs on sample data kept in your browser.

## Logins

- Admin: `admin`. Teaching staff: `zoo01` to `zoo48`, in the order of the People page. Students: their student number, imported from a CSV file.
- The starting passwords are issued privately (`department-logins.csv`, activated on Supabase with `create-logins.sql`). Never commit either file.
- `assets/js/preview-logins.js` holds only salted PBKDF2 hashes, so those logins also work in preview mode.

## Portal, messages and announcements

After signing in, everyone lands on **Home**: announcements, a to-do list (open quizzes for students), today's classes or conversations, and quick links. The top menu follows the role.

- **Messages** (lecturers and the admin only): direct conversations and group chats between staff. New messages arrive at once; the page also checks every few seconds. The admin is not added to other people's chats and cannot read them. A person only sees what was written after they joined a group.
- **Contact administration** (everyone signed in): a request with a subject and category, answered by the admin inside the same thread. Ten new requests a day per person at most.
- **Announcements**: the admin writes them for everyone, staff only or students only, and can pin them.
- **Research assistant** (lecturers and the admin only): ask a scientific question or write a complete review article. See the next section.
- **Administration** menu (admin): Courses, Accounts, New logins, Announcements, Support inbox.

## Research assistant (PubMed + AI)

Teaching staff can ask any scientific question and get an answer of the length they choose (brief, standard, detailed, or automatic), in English or Arabic, with numbered references. They can also write a complete review article (about 1,500, 3,000 or 5,000 words) with an abstract, a literature-search paragraph and a reference list, and download it as a Word file or print it to PDF. Everything is saved to a private History.

How the references stay real:

- The server searches PubMed first and gives the AI only the records it found. The AI cites them by label, and the server turns a label into a PMID only if that record was really retrieved. Anything else is dropped.
- The reference list is built from PubMed's own record (authors, title, journal, year, DOI, PMID), never typed by the AI.
- A second pass compares every cited statement with the abstract it cites, corrects what fails, and highlights what is still doubtful.
- Retracted papers, errata, letters, editorials and records without an abstract are left out. Only titles and abstracts are read, never full texts, and the page says so.

Switching it on (done once, by the admin):

1. Run `database/assistant.sql` (already applied to the live project). It adds a daily credit budget (100 a day for lecturers, 300 for the admin; change them in the table `ai_settings`) and the private History table.
2. Deploy the Edge Function in `supabase/functions/research-assistant/` with JWT verification **off** (every action checks the signed-in person in the database first).
3. In Supabase open **Edge Functions, Secrets** and add `GEMINI_API_KEY` (create a free key in Google AI Studio, aistudio.google.com; on the free tier Google may use the content to improve its products, so switch on billing there if that matters). Or add `ANTHROPIC_API_KEY` instead to use Claude (console.anthropic.com; the account needs a payment method). If both exist Gemini is used, unless the secret `AI_PROVIDER` is set to `anthropic`. Optional secrets: `NCBI_API_KEY` (free, makes PubMed more reliable), `NCBI_EMAIL`, `AI_PROVIDER`, `AI_MODEL_WRITE`, `AI_MODEL_FAST` (model names; by default the function tries current Gemini Flash models in turn). Never put a key in the website files or in a chat.
4. Open the function's address in a browser (a plain GET). It runs a small PubMed test and shows `"ok":true` when PubMed can be reached and read.

A short answer costs 1 credit, a detailed answer 2, and a full review 12 to 20. In money that is a few cents per answer and roughly 0.2 to 0.4 US dollars per review, depending on the models chosen.

## Courses

The admin adds, edits and deletes courses under **Courses**. Deleting a course also deletes its lectures, quizzes and results.

## Layout

| Path | What it holds |
| --- | --- |
| `assets/js/config.js` | Supabase project URL and publishable key |
| `assets/js/content.js` | Public text, courses and academic staff |
| `assets/js/api-demo.js`, `api-live.js` | Sample-data and Supabase back ends, same interface |
| `assets/js/portal/` | Portal shell (`core.js`), home dashboards, chat, contact, announcements, student, lecturer and admin screens |
| `database/schema.sql` | Tables, access rules and quiz marking (run once) |
| `database/messaging.sql` | Chat, contact requests and announcements (run once, after `schema.sql`) |
| `database/chat-files.sql` | Files and pictures in staff chat: private storage, up to 10 files of 25 MB per message (run once, after `messaging.sql`) |
| `database/assistant.sql` | Research assistant: daily credit budget and private History (run once, after `messaging.sql`) |
| `supabase/functions/research-assistant/` | The Edge Function: PubMed search, AI writing, citation checks (see the section above) |
| `assets/js/portal/assistant.js`, `md.js`, `docx.js` | The assistant page, a small safe Markdown reader and the Word-file writer |
| `database/sample-data.sql` | The three starting courses (run once) |

## Security

Access is enforced by the database rules in `schema.sql`, not by the pages. Quiz answers are stored where students cannot read them, and quizzes are timed and marked on the server. Chat and contact tables can only be read through the access rules; every write goes through a database function that checks who is asking. Only the publishable key belongs in `config.js`. Turn off **Allow new users to sign up** in Supabase.

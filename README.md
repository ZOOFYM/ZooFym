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
- **Administration** menu (admin): Courses, Accounts, New logins, Announcements, Support inbox.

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
| `database/sample-data.sql` | The three starting courses (run once) |

## Security

Access is enforced by the database rules in `schema.sql`, not by the pages. Quiz answers are stored where students cannot read them, and quizzes are timed and marked on the server. Chat and contact tables can only be read through the access rules; every write goes through a database function that checks who is asking. Only the publishable key belongs in `config.js`. Turn off **Allow new users to sign up** in Supabase.

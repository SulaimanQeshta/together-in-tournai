# Together in Tournai

Independent community project; it is not an official Belgian Red Cross website. Do not use the Red Cross emblem or imply institutional endorsement without permission.

## Languages
The public site includes English and French. Visitors can switch languages in the header. Gallery, video, music and About content can be entered in both languages from the admin page.

## Connect a NEW Supabase project
1. Create a new project at https://supabase.com/dashboard.
2. In Project Settings / API, copy the Project URL and the Publishable key (or legacy anon key). Never use a secret or service_role key in browser code.
3. Put those two values in `config.js`.
4. Open SQL Editor in the new project and run the complete `supabase-setup.sql` file.
5. In Authentication > Users, create the administrator account. Copy its user UUID.
6. In SQL Editor, replace `ADMIN_USER_UUID` in the final commented UPDATE statement with that UUID, remove the leading `--` from the two SQL lines, and run it. This assigns the admin role.
7. Deploy the site files to GitHub Pages or another static host. Open `admin.html` and sign in with the admin account.

The SQL creates new tables (`gallery`, `videos`, `music`, `site_content`) and a public `media` Storage bucket with row-level security. It is intended for a fresh Supabase project.

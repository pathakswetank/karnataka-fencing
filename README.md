# Karnataka Fencing Association website

Plain HTML, CSS and JavaScript. No build step.

## Publish with GitHub Pages
1. Create a repository on GitHub and push these files to the `main` branch.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
4. The site appears at `https://<username>.github.io/<repository>/` after a few minutes.

## Edit content
- Page text: edit the matching `.html` file.
- Menu and footer: `assets/site.js`.
- Colours and layout: `assets/style.css`.
- Logo: replace `assets/logo.png` and `assets/favicon.png`.

## Staff area: publishing results and athlete profiles

`admin.html` lets staff publish without touching the code. It uses [Supabase](https://supabase.com). Until it is set up, the public pages show the content written in the files.

### One-time setup
1. Create a Supabase project with an **Association** email. Choose the Mumbai region.
2. **SQL Editor > New query**: paste `supabase/schema.sql` and Run. Then do the same with `supabase/seed-results.sql`.
3. **Authentication > Sign In / Providers**: turn **off** "Allow new users to sign up".
4. **Authentication > Users > Add user**: create each staff member with a temporary password and "Auto Confirm User".
5. For each of them, run in the SQL Editor (with their email):
   ```sql
   insert into public.admins select id from auth.users where email = 'staff@example.com';
   ```
6. **Project Settings > API**: copy the Project URL and the anon (publishable) key into `assets/config.js`, then push.
7. Staff sign in at `admin.html` and change their password.

Never put the `service_role` / secret key or a password in this repository. It is public.

### Removing someone
Delete the user under **Authentication > Users**. A forgotten password is handled the same way: delete the user and add them again (steps 4 and 5).

### Good to know
- New results appear on the Results page at once. The winners on the Home and Championships pages are still edited in the HTML.
- Publish athletes only with consent (a parent or guardian for minors). Never publish dates of birth, phone numbers, addresses or ID numbers.
- A hidden profile is not listed, but its photo can still be opened by anyone who has its exact link. Delete the profile to remove the photo.
- Supabase's free plan may pause an inactive project. If so, the Results page shows its saved copy; restore the project from the Supabase dashboard.
- With a custom domain, update **Authentication > URL Configuration > Site URL**.


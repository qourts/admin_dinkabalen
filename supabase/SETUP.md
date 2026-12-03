# Match Control setup (Supabase)

Match Control lives at `https://qourts.github.io/dinkabalen/qourtsadmin/`. The page itself is public, like any GitHub Pages file, but it shows nothing and can change nothing until an admin signs in. The database refuses everyone else.

Do this once, a few days before the event.

## 1. Create the project

1. In Supabase, create a new project (any name, e.g. `dinkabalen`; Singapore is the closest region).
2. Open **SQL Editor → New query**, paste all of `dinkabalen-setup.sql` and click **Run**. It is safe to run again later.

## 2. Close public sign-ups

**Authentication → Sign In / Providers**: keep Email on and turn **Allow new users to sign up** off. Only you create accounts.

## 3. Create the admin accounts

For each person who will score:

1. **Authentication → Users → Add user → Create new user**: their email and a password, with **Auto Confirm User** ticked.
2. In the **SQL Editor**, give the account its role: `owner` for people allowed to clear every result after a rehearsal, `scorer` for everyone else.

   ```sql
   insert into public.dk_admins (user_id, email, role)
   select id, email, 'owner' from auth.users where email = 'person@example.com';
   ```

To remove someone: `delete from public.dk_admins where email = 'person@example.com';` They lose access at once.

## 4. Connect the site

Copy the **Project URL** (Project Settings → Data API, or the **Connect** button) and the **publishable** key (Project Settings → API Keys, starts with `sb_publishable_`). Put both in `player-portal/config.js`:

```js
window.DINKABALEN_CONFIG = {
  supabaseUrl: 'https://abcdefghijklmnop.supabase.co',
  publishableKey: 'sb_publishable_...'
};
```

The publishable key is meant to be public; the database rules protect the data. **Never** put the secret / `service_role` key in any file.

## 5. Publish and check

Push the `player-portal` repository. It must contain `index.html`, `config.js` and the whole `qourtsadmin/` folder. Then:

1. Open `https://qourts.github.io/dinkabalen/qourtsadmin/`, sign in, open **Teams** and save one team.
2. Open the player portal on a phone: the line under the title should end in **· live**, and the team should show within 20 seconds.
3. Run a short rehearsal, then an owner clears it: **Activity → Clear all results…**, type RESET.

## On the day

- Every scorer signs in on their own phone. Scores show on other screens and on the portal within seconds.
- Tap **Download backup** after every round. If the internet fails, open the offline Admin (`admin/index.html`) on the desk laptop and use **Matches → Import or restore a backup**.

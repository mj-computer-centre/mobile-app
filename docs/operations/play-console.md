# Play Console from the terminal

`pnpm play` ([`scripts/play.mjs`](../../scripts/play.mjs)) manages the app in Google Play Console through Google's Play Developer API: builds, tracks and rollouts, the store listing and its pictures, testers and reviews; and, with the same key, the Reporting API (crashes and ANRs). Claude Code uses it when asked to upload a build, move it to closed testing or reply to reviews. `pnpm play` on its own prints every command.

## How it is connected

- A service account, `play-console`, in the centre's Google Cloud project (the one with Google sign-in and the YouTube key). The project has the Google Play Android Developer API and the Play Developer Reporting API turned on.
- The owner invited that account in Play Console → Users and permissions, with every permission for this app and none for the developer account (it cannot add users or see money).
- Its key is `~/.config/mjcc/play-service-account.json` on the developer's Mac, readable only by its user. It lives outside the repository so it can never be committed. Never paste it into a chat, an issue or Supabase. Set `PLAY_SERVICE_ACCOUNT_KEY` to use a key somewhere else.

`pnpm play check` prints the service account's address and confirms Play lets it in.

## Setting it up

1. Sign gcloud in to the centre's Gmail, in a terminal tab of its own (it asks for a code):

   ```bash
   gcloud auth login --no-launch-browser
   ```

   Open the address it prints in a private window and sign in with the centre's account only; a browser signed in to several Google accounts can show "400. That's an error." Signing in makes that account gcloud's active one. If you use gcloud for other work, switch back with `gcloud config set account <your usual account>` and pass `--account` as below.

2. Create the service account and its key:

   ```bash
   A=--account=<centre's Gmail>; P=--project=<project id>   # gcloud projects list $A
   gcloud services enable androidpublisher.googleapis.com playdeveloperreporting.googleapis.com iam.googleapis.com $A $P
   gcloud iam service-accounts create play-console --display-name="Play Console" $A $P
   mkdir -p ~/.config/mjcc && chmod 700 ~/.config/mjcc
   (umask 077; gcloud iam service-accounts keys create ~/.config/mjcc/play-service-account.json \
     --iam-account=play-console@<project id>.iam.gserviceaccount.com $A $P)
   ```

   For a minute or so after it is made, Google refuses a new key with "Invalid JWT Signature".

3. In Play Console, signed in as the owner: **Users and permissions → Invite new users**, the service account's address, **App permissions → Add app →** this app, tick everything, **Invite user**. Leave the account permissions empty.

4. `pnpm play check`. "The caller does not have permission" just after inviting is normal: a new invitation can take a few hours to start working.

## Everyday use

```bash
pnpm play status                                   # every track and what is on it
pnpm play upload app.aab --notes "New Tally unit"  # to internal testing
pnpm play promote internal alpha                   # internal → closed testing
pnpm play promote alpha production --fraction 0.2 --production   # 20% of users
pnpm play rollout production complete --production
pnpm play reviews
pnpm play reply <review-id> "Thank you! …"
```

The app bundle comes from `npx eas-cli@latest build --profile production --platform android` ([release.md](release.md)); download the `.aab` from the build's page and upload it. `eas submit` works too, but needs its own copy of the key stored in EAS.

Anything that writes to the production track also needs `--production`, so nothing reaches the public by accident. If Play says changes "cannot be sent for review automatically", run the command again with `--no-review` and press **Send for review** in Play Console → Publishing overview.

For anything without its own command, `pnpm play api` calls the API directly, for example `pnpm play api GET 'edits/{edit}/details' --edit` or the Reporting API with a full `https://playdeveloperreporting.googleapis.com/…/apps/{package}/…` address.

## What still needs the browser

Google keeps these out of the API:

- Creating the app, and uploading its very first build.
- The first release of an app that has never been released: the API accepts only a draft (`--status draft`), which you then roll out once from Play Console.
- The content rating questionnaire, target audience, app access (sign-in details for reviewers), ads and the other declarations. The Data safety form can be sent through the API only as Play Console's own CSV export, so fill it in on the page ([play-store-listing.md](play-store-listing.md)).
- Testers by email list: the API manages Google Groups only.
- Users and permissions, the payments profile and identity checks.
- Install numbers and other statistics (Play exports them to Cloud Storage; not set up).

## Taking access away

Either is enough: remove the service account in Play Console → Users and permissions, or delete its key:

```bash
gcloud iam service-accounts keys list --iam-account=play-console@<project id>.iam.gserviceaccount.com $A $P
gcloud iam service-accounts keys delete <key id> --iam-account=play-console@<project id>.iam.gserviceaccount.com $A $P
```

If the key file is ever copied somewhere it should not be, delete that key and make a new one (step 2).

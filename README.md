# The Spoon Rack

Muster your army. Avoid the spoon. A Warhammer 40,000 list builder for the Wooden Spoon Warriors (11th edition data from 40kdc-data).
One repository gives you two ways to use it from the same `www/` folder:

- **Android app** (an APK built by GitHub Actions)
- **Web app for iPhone and everything else** (GitHub Pages, installed to the Home Screen)

Everything below is done in a web browser. You do not need Android Studio, Xcode or any developer tools.

## One-time setup (about 25 minutes)

**1. Make a repository.** Sign in at github.com, press **+** then **New repository**. Name it `The-Spoon-Rack`, choose **Public**, press **Create repository**.
It must be public: the app downloads data updates from it, and public repositories get free builds and free web hosting.
Turn on two-factor sign-in for your GitHub account (Settings > Password and authentication). Your account is the only thing that can change the app.

**2. Upload these files.** Unzip this folder on a computer. On the new repository page press **uploading an existing file** (or **Add file > Upload files**).
Drag in everything from inside the folder, including the `.github` folder, then **Commit changes**.
- Mac hides folders that start with a dot. In Finder press `Cmd + Shift + .` to show them.
- If `.github` did not upload, use **Add file > Create new file**, type `.github/workflows/build-apk.yml` as the name and paste in `workflows-copy/build-apk.yml`. Repeat for `pages.yml` and `update-data.yml`.

**3. Let the workflows run.** Settings > Actions > General > Workflow permissions: choose **Read and write permissions**, **Save**.

**4. Add the signing key as secrets (Android only).** The Android app must be signed with a private key that is never put in the repository.
You are given `GITHUB-SECRETS.txt` and `spoon-rack-release.keystore` separately. In the repository go to Settings > Secrets and variables > Actions > **New repository secret** and add the four items in that text file, with exactly those names.
Keep the key file and passwords in your password manager and **do not upload them to the repository**. If you lose them you cannot ship an update that installs over the old app.
If you ever need a new key, make one, replace the four secrets, and everyone uninstalls and reinstalls once (export lists first).

**5. Turn on the web app.** Settings > Pages > **Source: GitHub Actions**. Then open the Actions tab, pick **Publish web app**, press **Run workflow**.
When it finishes (about a minute) your web app is at `https://YOUR-NAME.github.io/The-Spoon-Rack/`.

**6. Build the Android app.** Actions tab > **Build Android app** > **Run workflow**. It takes 6 to 10 minutes. A green tick means it worked.
Then on the phone open the repository in the browser > **Releases** > newest > tap `the-spoon-rack.apk`. Allow installs from your browser if asked, then **Install**. If Play Protect warns about an unknown developer choose **Install anyway**: it is not from the Play Store.

## Using it on iPhone

Open the web app link in **Safari**, tap the **Share** button, then **Add to Home Screen**. It opens full screen with the Spoon Rack icon and works offline once it has loaded.
Add it to the Home Screen rather than just bookmarking it. iPhone can clear the saved data of ordinary Safari tabs after about a week without use, and Home Screen apps are safer.
Android users can do the same from Chrome (menu > Install app) if they prefer the web version.

## Backups and sharing lists

Lists are saved on the device only. In the menu choose **Backup and sharing** to save or copy a backup of every list, or to restore from a file, pasted text or a share link. Imports add lists alongside existing ones; they never replace your lists. Lists this version cannot open are skipped and counted.

Each list on the front page has a **Share** button. A share link opens the web app and adds the list to its saved lists. To move a list into the installed Android app, save the list file, then open **Backup and sharing** in the app and choose that file. The phone's **Send...** option shares the link.

The encoded list data does not include your email or profile name. The public link uses this repository's GitHub Pages address, which includes the repository owner's GitHub username. Anyone who has the link can read the list, so only share it with people you trust.

Use **Report a problem** in the menu or About page to open a pre-filled GitHub issue. Submitting an issue uses your GitHub account, so your account name may be visible on the issue.

## Updating the unit data

In the app menu choose **Game data updates**, press **Check for updates**, then **Download update** if one is offered. Your lists stay.
The repository also checks for new 40kdc-data releases every day by itself (**Update unit data** in the Actions tab) and republishes the web app.

## Updating the app itself

Only needed when screens or rules change. Upload the new files over the old ones (step 2). The web app redeploys by itself and a new Android release appears. Install the new `the-spoon-rack.apk` over the old one.
Every build is signed with your key, so it installs as an update and keeps the lists. The Android app checks GitHub Releases when it opens. If a newer build is available, it offers a **Download update** prompt. This opens the official release download in the browser; Android still asks the user to approve installation. You can also check manually under **Game data updates > App updates**.

## Security notes

- Nobody can change your app without your GitHub login. Use two-factor sign-in, and never merge a pull request you do not understand.
- Never put passwords, tokens or the signing key in the repository. Its history is public and permanent.
- Only install APKs from your own repository's Releases page.
- Turn on branch protection for `main` if you like (Settings > Branches).

## If a build fails

Open the failed run in the Actions tab, click the red step, and copy the last 30 or so lines of the log. Send them to Claude.
If **Build Android app** stops with "Signing secrets are missing", step 4 is not finished.

## What is in the folder

- `www/` the app (`index.html`), its data (`data.json`, `loadouts.json`, `crunch.json`), the web app files (`manifest.webmanifest`, `sw.js`, `icons/`)
- `tools/` scripts the daily job uses to rebuild the data and the damage engine
- `scripts/` patches applied to the generated Android project
- `.github/workflows/` the three cloud jobs (`build-apk`, `pages`, `update-data`); `workflows-copy/` is a spare copy for step 2
- `resources/` launcher icons and the team logo (rebuild icons with `python3 tools/make-icons.py`)
- `LICENSE` and `NOTICE.md` licence and credits

Unofficial fan tool, not affiliated with Games Workshop. Credits are on the About page and in `NOTICE.md`. The app shows the required "Powered by 40kdc-data" credit.

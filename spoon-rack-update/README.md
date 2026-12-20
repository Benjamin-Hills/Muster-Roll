# The Spoon Rack for Android

A Warhammer 40,000 list builder (11th edition data from 40kdc-data), packaged as an Android app.
GitHub builds the app for you in the cloud, so you do not need Android Studio or any developer tools.
All steps below are done in a web browser.

## One-time setup (about 15 minutes)

**1. Make a repository.**
Sign in at github.com, press **+** then **New repository**. Name it `muster-roll`, choose **Public**, and press **Create repository**.
It must be public: the app downloads data updates from it, and public repositories get free builds.

**2. Upload these files.**
Unzip this folder on a computer. On your new repository page press **uploading an existing file** (or **Add file > Upload files**).
Drag in everything from inside the unzipped folder, including the `.github` folder, then press **Commit changes**.
- Mac hides folders that start with a dot. In Finder press `Cmd + Shift + .` to show them.
- If the `.github` folder did not upload, use **Add file > Create new file**, type `.github/workflows/build-apk.yml` as the name, and paste in the contents of `workflows-copy/build-apk.yml`. Do the same for `update-data.yml`.

**3. Let the workflows publish.**
Go to **Settings > Actions > General**, scroll to **Workflow permissions**, choose **Read and write permissions**, and press **Save**.

**4. Build the app.**
Open the **Actions** tab. If GitHub asks, press the green button to enable workflows.
Pick **Build Android app** on the left, press **Run workflow**, then **Run workflow** again.
It takes about 6 to 10 minutes. A green tick means it worked.

**5. Install it on your phone.**
On your phone, open your repository in the browser, tap **Releases** (right-hand side, or under the code list), open the newest one, and tap `the-spoon-rack.apk` to download it.
Open the downloaded file. Android asks you to allow installs from your browser: allow it, then press **Install**.
If Play Protect warns about an unknown developer, choose **Install anyway**. That is expected, because the app is not from the Play Store.

## Updating the unit data

Open the app, scroll to the bottom, open **Data version and updates**.
Your repository name is already filled in. Press **Check for updates**, then **Download update** if one is offered. The app reloads with the new data and your saved lists stay.

The repository checks for a new 40kdc-data release every day by itself (**Update unit data** in the Actions tab) and stores fresh files for the app to download.
You can also press **Run workflow** on it yourself to check right now.
If GitHub ever pauses the schedule after a quiet spell, open the Actions tab and press **Enable**.

**Use built-in data** (same panel) throws away a downloaded update and goes back to the data inside the installed app.
When you install a newer build of the app, whichever data is newer wins, so you never go backwards.

## Updating the app itself

Only needed when the app's screens or rules change, not for data. Upload the new files over the old ones (same steps as above, step 2).
The build runs on its own, and a new release appears. Install the new `the-spoon-rack.apk` over the old one.
Every build is signed with the same key from the `signing` folder, so it installs as an update and keeps your lists.
That key is public in the repository. That is fine for an app you install yourself, but do not publish this app on a store with it.

## If the build fails

Open the failed run in the Actions tab, click the red step, and copy the last 30 or so lines of the log. Send them to Claude.

## What is in the folder

- `www/` the app itself (`index.html`) and its data files
- `tools/` the scripts the daily job uses to rebuild the data
- `scripts/` patches applied to the generated Android project (signing, version, icon)
- `.github/workflows/` the two cloud jobs
- `resources/` launcher icons, `signing/` the fixed signing key

Data: 40kdc-data, https://github.com/wn-mitch/40kdc-data (enrichment data under CC BY 4.0). The app shows the required "Powered by 40kdc-data" credit.
This is an unofficial fan tool, not affiliated with Games Workshop.

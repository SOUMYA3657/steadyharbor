# Push the independent project to GitHub

Only the independent folder belongs in the new repository. The parent ChatBotAI folder is a different local Git repository containing the previous prototype. Never push the parent or upload its ZIP files. The independent project has its own .git directory and branch main.

## 1. Confirm the directory

Open a PowerShell terminal. Verify the first command prints the independent root.

~~~powershell
Set-Location C:\Projects\ChatBotAI\SteadyHarbor
git rev-parse --show-toplevel
git status --short
git remote -v
git diff --cached --stat
git diff --cached --check
~~~

Expected root is `C:/Projects/ChatBotAI/SteadyHarbor`. Check the actual file list and screenshots. Model weights, virtual environments, generated native projects, dependencies, secrets and archives are excluded. Review [provenance](../NOTICE.md) and decide how you want others to use your code. No license has been selected for you.

## 2. Review your Git identity and commit

Review author details on your own machine. Git includes both fields in commits. Use your verified GitHub email or the exact privacy address shown in GitHub email settings.

~~~powershell
git config user.name
git config user.email
~~~

If you need to change them for this repository, substitute your values below.

~~~powershell
git config --local user.name "YOUR NAME"
git config --local user.email "YOUR GITHUB EMAIL"
~~~

The prepared files are already staged. If you edit them, review the changes before staging again. The local release script uses the trusted staged version of the preview builder. It checks paths, selected credential patterns and Markdown links. It cannot detect every private detail.

~~~powershell
git add -- .
git diff --cached --stat
git diff --cached --check
python tools/release.py
git commit -m "Build SteadyHarbor with private journaling and hybrid retrieval"
~~~

The review archives and hashes are in artifacts. Keep them out of Git. GitHub should show the source folders directly.

## 3. Create and connect the repository

On [GitHub](https://github.com/new), create an empty repository named **steadyharbor**. Start private if you want to review it before making it public. Leave the generated README, .gitignore and license options unselected. Substitute the actual account name for YOUR_USERNAME. Run remote add only if there is no existing origin.

~~~powershell
git remote add origin https://github.com/YOUR_USERNAME/steadyharbor.git
git remote -v
git push -u origin main
~~~

Use GitHub’s browser sign-in when prompted. Do not paste passwords or tokens into the URL, project or chat. If the remote already contains work, reconcile the histories first. Do not force-push. [GitHub’s local repository guide](https://docs.github.com/en/repositories/creating-and-managing-repositories/adding-locally-hosted-code-to-github).

A suitable About description is “A guest-first recovery companion with BM25 and MiniLM search, optional local AI, and an encrypted personal logbook.” Suggested topics include fastapi, rag, onnxruntime, ollama, javascript and capacitor.

## 4. Publish the interactive portfolio only when ready

The [Verify workflow](../.github/workflows/checks.yml) runs on push and pull request. Check Actions for a successful run before deploying. Confirm repository visibility, Pages eligibility, account limits and billing settings. No workflow has been run on GitHub during local preparation.

1. Under Settings → Pages, choose **GitHub Actions** as the publishing source. [GitHub Pages configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
2. Restrict the github-pages environment to main and enable deployment review if available.
3. Open Actions → **Publish portfolio** → Run workflow. Select main and tick the confirmation only when you intend to publish. The workflow uploads only index.html, style.css, bay.svg and crest.svg from artifacts/preview.
4. Copy the HTTPS URL from the successful deployment. Test all six examples in a private window on desktop and mobile. Check that the source links work and no private data appears.
5. Add the verified link to About and README as **Interactive sample preview**. The site has no live backend or user input. Keep the developer workspace local. A public repository also makes the source code readable independently of the preview.

As an alternative, the [Render blueprint](../render.yaml) builds the same four files with `python3 tools/preview.py` and serves `artifacts/preview`. Connecting a service can publish immediately. Check the host's pricing and traffic allowances before creating it. No API key, hosted model or external database is needed for either preview option.

For later releases, review and push a new commit, wait for checks, then publish manually. To roll back, revert the bad commit and republish a reviewed revision. Unpublish the site if it contains unintended information. If a credential is exposed, revoke it and review the repository history.

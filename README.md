# 2048 · Nikola Dimitrovski (232032)

A browser-based tile-merging game built with JavaScript and Express. Enter a username on your first visit, then play with the arrow keys, WASD, on-screen buttons, or swipes. The browser remembers your username and personal best. The server keeps each username’s highest submitted score and shows the top ten.

## Task 1 · Run locally with Docker

Start Docker Desktop in Linux-container mode, then run these commands in the project directory.

```powershell
docker pull node:22-alpine
docker compose up --build -d
docker compose ps
```

Open [http://localhost:8080](http://localhost:8080). The base image is the [official Node.js image on Docker Hub](https://hub.docker.com/_/node). Compose builds the app image as `2048-232032:1.0.0`. Express serves the game and leaderboard API from one container and listens on `0.0.0.0:$PORT` (`8080` by default).

To run directly with Node.js 22 or newer, use `npm ci` and then `npm start`. To stop the Compose container, use `docker compose down`.

## Task 2 · Push to Google Artifact Registry

Run the following in PowerShell with Docker and the Google Cloud CLI installed. Sign in with `gcloud auth login` if needed and replace `YOUR_PROJECT_ID` with the ID of a billing-enabled Google Cloud project. Use your existing Docker repository if you already created one.

```powershell
$projectId = 'YOUR_PROJECT_ID'
$region = 'europe-west1'
$repository = 'university-apps'
$registryHost = "$region-docker.pkg.dev"
$image = "$registryHost/$projectId/$repository/2048:1.0.0"

gcloud services enable artifactregistry.googleapis.com run.googleapis.com --project $projectId
gcloud artifacts repositories create $repository --repository-format=docker --location $region --project $projectId
gcloud auth configure-docker $registryHost
docker buildx build --platform linux/amd64 --load -t $image .
docker push $image
```

See [Google’s Artifact Registry quickstart](https://docs.cloud.google.com/artifact-registry/docs/docker/store-docker-container-images).

## Task 3 · Deploy to Cloud Run

With the same PowerShell variables, deploy the image and use the service URL printed by the command. `--allow-unauthenticated` makes the game publicly accessible.

```powershell
gcloud run deploy game-2048 --image $image --region $region --project $projectId --port 8080 --max 1 --allow-unauthenticated
```

The leaderboard lives in the Express process. `--max 1` sets the service’s maximum to one instance so players normally share one leaderboard. Scores reset when the instance restarts, scales to zero, or is replaced during a deployment. The game submits scores from the browser, and the API validates their format. See [Cloud Run deployment](https://docs.cloud.google.com/run/docs/deploying) and [maximum instances](https://docs.cloud.google.com/run/docs/configuring/max-instances).

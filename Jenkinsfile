// Pipeline CI/CD de Maison Atlas (US14 + US16 + US17).
// Code → install → lint → typecheck → tests → image Docker → test de fumée → push ECR → déploiement EC2 (main uniquement).
//
// Paramètres provisoires convenus avec l'équipe (voir docs/backlog.md) :
//   - Dockerfile à la racine, application sur le port 3000 (Ikrame)
//   - dépôt ECR « boutique », région eu-west-3, credential Jenkins « aws-ecr » (Safaa)
// Aucun secret ici : les clés AWS sont dans le gestionnaire de credentials Jenkins.

pipeline {
  agent any

  options {
    timestamps()
    // 45 min : la construction de l'image en amd64 sur un Mac Apple Silicon (émulation) peut dépasser 20 min.
    timeout(time: 45, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '20'))
    disableConcurrentBuilds()
  }

  // Déclenché par le webhook GitHub (US15).
  triggers {
    githubPush()
  }

  parameters {
    booleanParam(name: 'FORCE_PUSH', defaultValue: false, description: 'Pousser vers ECR même hors de la branche main')
  }

  environment {
    APP_NAME           = 'boutique'
    AWS_REGION         = 'eu-west-3'
    ECR_REPOSITORY     = 'boutique'
    AWS_CREDENTIALS_ID = 'aws-ecr'
    APP_PORT           = '3000'
    // Les tests n'ont pas besoin de base (Prisma simulé) ; valeurs factices pour le build.
    DATABASE_URL       = 'postgresql://ci:ci@localhost:5432/ci?schema=public'
    NEXT_TELEMETRY_DISABLED = '1'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        script {
          env.GIT_SHORT = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
          env.IMAGE_TAG = "${env.BUILD_NUMBER}-${env.GIT_SHORT}"
          env.IMAGE     = "${env.APP_NAME}:${env.IMAGE_TAG}"
          env.HAS_DOCKERFILE = fileExists('Dockerfile') ? 'true' : 'false'
        }
        echo "Image : ${env.IMAGE} · Dockerfile présent : ${env.HAS_DOCKERFILE}"
      }
    }

    stage('Install') {
      steps {
        sh 'node --version && npm --version'
        sh 'npm ci --no-audit --no-fund'
        sh 'npx prisma generate'
      }
    }

    stage('Qualité') {
      parallel {
        stage('Lint') {
          steps { sh 'npm run lint' }
        }
        stage('Typecheck') {
          steps { sh 'npm run typecheck' }
        }
      }
    }

    stage('Tests') {
      steps {
        sh 'npm run test:coverage'
      }
      post {
        always {
          junit allowEmptyResults: true, testResults: 'reports/junit.xml'
          archiveArtifacts artifacts: 'coverage/lcov.info', allowEmptyArchive: true
        }
      }
    }

    // SonarQube (US12, Douaa) : analyse du code + couverture (coverage/lcov.info), puis Quality Gate.
    // Activée par la variable globale Jenkins SONARQUBE_ENABLED=true une fois le serveur configuré
    // (serveur « sonarqube » et outil « sonar-scanner » : voir docs/douaa/01-documentation-technique.md).
    // Quand elle est active, une Quality Gate en échec arrête le pipeline avant l'image Docker.
    stage('SonarQube') {
      when { environment name: 'SONARQUBE_ENABLED', value: 'true' }
      steps {
        script {
          def scannerHome = tool 'sonar-scanner'
          withSonarQubeEnv('sonarqube') {
            sh "${scannerHome}/bin/sonar-scanner -Dsonar.projectVersion=${env.IMAGE_TAG}"
          }
        }
      }
    }

    stage('Quality Gate') {
      when { environment name: 'SONARQUBE_ENABLED', value: 'true' }
      steps {
        timeout(time: 10, unit: 'MINUTES') {
          waitForQualityGate abortPipeline: true
        }
      }
    }

    stage('Build image Docker') {
      when { environment name: 'HAS_DOCKERFILE', value: 'true' }
      steps {
        sh '''
          # Le serveur EC2 (t3.micro) est en x86 : on force cette architecture,
          # même si Jenkins tourne sur un Mac Apple Silicon (ARM).
          docker build \
            --platform linux/amd64 \
            --build-arg APP_VERSION="$IMAGE_TAG" \
            --label org.opencontainers.image.revision="$GIT_COMMIT" \
            -t "$IMAGE" .
        '''
      }
    }

    stage('Test de fumée') {
      when { environment name: 'HAS_DOCKERFILE', value: 'true' }
      steps {
        // Démarre l'image et interroge /api/health?probe=live (US03) depuis le conteneur lui-même,
        // pour ne dépendre ni du réseau de l'hôte ni de curl/wget dans l'image.
        sh '''
          SMOKE="smoke-$APP_NAME-$BUILD_NUMBER"
          docker rm -f "$SMOKE" >/dev/null 2>&1 || true
          docker run -d --name "$SMOKE" \
            -e AUTH_SECRET=smoke-test-secret-smoke-test-secret-123 \
            -e DATABASE_URL="$DATABASE_URL" \
            -e APP_VERSION="$IMAGE_TAG" \
            "$IMAGE"
          for i in $(seq 1 30); do
            if docker exec "$SMOKE" node -e "fetch('http://localhost:$APP_PORT/api/health?probe=live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
              echo "Application en bonne santé après ${i}s"
              docker rm -f "$SMOKE" >/dev/null
              exit 0
            fi
            sleep 1
          done
          echo "L'application ne répond pas sur /api/health"
          docker logs "$SMOKE" || true
          docker rm -f "$SMOKE" >/dev/null 2>&1 || true
          exit 1
        '''
      }
    }

    stage('Push ECR') {
      when {
        allOf {
          environment name: 'HAS_DOCKERFILE', value: 'true'
          anyOf {
            branch 'main'
            expression { env.GIT_BRANCH in ['main', 'origin/main'] }
            expression { params.FORCE_PUSH }
          }
        }
      }
      steps {
        withCredentials([[$class: 'AmazonWebServicesCredentialsBinding', credentialsId: env.AWS_CREDENTIALS_ID]]) {
          sh '''
            ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
            REGISTRY="$ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com"
            REMOTE="$REGISTRY/$ECR_REPOSITORY"

            aws ecr get-login-password --region "$AWS_REGION" \
              | docker login --username AWS --password-stdin "$REGISTRY"

            docker tag "$IMAGE" "$REMOTE:$IMAGE_TAG"
            docker tag "$IMAGE" "$REMOTE:latest"
            docker push "$REMOTE:$IMAGE_TAG"
            docker push "$REMOTE:latest"
            docker logout "$REGISTRY"

            echo "$REMOTE:$IMAGE_TAG" > ecr-image.txt
          '''
        }
        archiveArtifacts artifacts: 'ecr-image.txt'
      }
    }

    // US17 — déploiement sur l'EC2 créé par Terraform (infra/aws).
    // Prérequis Jenkins : variable globale EC2_HOST (sortie ec2_public_ip) et
    // credential SSH « ec2-ssh » (utilisateur ec2-user, clé privée ~/.ssh/boutique-ec2).
    stage('Déploiement EC2') {
      when {
        allOf {
          environment name: 'HAS_DOCKERFILE', value: 'true'
          expression { env.EC2_HOST?.trim() }
          anyOf {
            branch 'main'
            expression { env.GIT_BRANCH in ['main', 'origin/main'] }
            expression { params.FORCE_PUSH }
          }
        }
      }
      steps {
        withCredentials([sshUserPrivateKey(credentialsId: 'ec2-ssh', keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')]) {
          sh '''
            IMAGE_URI=$(cat ecr-image.txt)
            OPTS="-i $SSH_KEY -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15"
            TARGET="$SSH_USER@$EC2_HOST"

            ssh $OPTS "$TARGET" 'mkdir -p ~/boutique'
            scp $OPTS deploy/docker-compose.yml deploy/deploy.sh "$TARGET:~/boutique/"
            ssh $OPTS "$TARGET" "bash ~/boutique/deploy.sh '$IMAGE_URI'"
          '''
        }
        echo "Application en ligne : http://${env.EC2_HOST}"
      }
    }
  }

  post {
    always {
      script {
        if (env.HAS_DOCKERFILE == 'true' && env.IMAGE) {
          sh 'docker image rm -f "$IMAGE" >/dev/null 2>&1 || true'
        }
        if (env.HAS_DOCKERFILE != 'true') {
          echo 'Aucun Dockerfile à la racine : étapes Docker et ECR ignorées (en attente de US06).'
        }
      }
    }
    success { echo "Pipeline réussi : ${env.IMAGE_TAG}" }
    failure { echo 'Pipeline en échec : voir l\'étape en rouge.' }
  }
}

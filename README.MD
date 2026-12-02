# ClusterControl

Aplicación web para administrar clusters y consultar telemetría de dispositivos
conectados por MQTT. Incluye una API, una interfaz web, PostgreSQL y un broker
MQTT.

## Requisitos

- Docker Desktop o Docker Engine con Docker Compose v2.
- Git.

No necesitas instalar Node.js ni Python para iniciar la aplicación con Docker.

## Desarrollo

1. Si todavía no tienes el archivo local de desarrollo, créalo desde su
   plantilla:

   ```powershell
   if (-not (Test-Path .env.development.local)) {
     Copy-Item .env.development.example .env.development.local
   }
   ```

   En Linux o macOS:

   ```sh
   [ -f .env.development.local ] || cp .env.development.example .env.development.local
   ```

   `.env.development.local` es local y no se sube a Git. El Compose de desarrollo
   usa credenciales de prueba `admin` / `admin123` y crea clusters de ejemplo.
   No sobrescribas un archivo local que ya tenga tu configuración. No expongas
   este entorno ni uses esas credenciales en producción. El broker de desarrollo
   permite conexiones MQTT anónimas; mantenlo en una red local de confianza.
   La plantilla ya configura `API_URL` y los puertos locales. Si accedes desde
   otro equipo, cambia `localhost` por la IP o DNS del servidor.

2. Desde la raíz del repositorio, inicia los servicios:

   ```powershell
   docker compose --env-file .env.development.local -f docker-compose.dev.yml up --build -d --wait --wait-timeout 240
   ```

   Compose espera a que Mosquitto y el backend estén disponibles antes de iniciar
   los servicios que dependen de ellos. El modificador `-d` deja el entorno en
   segundo plano; si lo inicias sin `-d`, `Ctrl+C` detiene los contenedores.

3. Abre <http://localhost:4200> e inicia sesión. Otros accesos locales:

   - API: <http://localhost:3000>
   - pgAdmin: <http://localhost:5050> (por defecto, `admin@example.com` /
     `development-only-change-me`)
   - MQTT: `localhost:1884`

   Desarrollo publica MQTT en `1884` para poder convivir con producción en
   `1883`. Si ese puerto ya está ocupado, cambia `MQTT_HOST_PORT` en
   `.env.development.local`. Los puertos de API, web, PostgreSQL y pgAdmin
   también se pueden cambiar allí si hiciera falta.

El código fuente del backend y frontend está montado desde el host. Al guardar
cambios, Nest reinicia la API y Angular actualiza la web automáticamente; no
hace falta reconstruir las imágenes para cambios de código. Los cambios en
dependencias o Dockerfiles sí requieren reconstrucción:

```powershell
docker compose --env-file .env.development.local -f docker-compose.dev.yml up --build -d backend frontend
```

El entorno incluye PostgreSQL, Mosquitto, el simulador MQTT y un contenedor de
pruebas industriales que queda en espera hasta que lo uses. El simulador
publica telemetría de ejemplo para China y Alemania; el dashboard de desarrollo
muestra esas lecturas junto con las de dispositivos reales, pero excluye los
datos de pruebas industriales. Si cambias la configuración del clima, agrega tu
`OPENWEATHER_API_KEY` a `.env.development.local` y recrea el backend:

```powershell
docker compose --env-file .env.development.local -f docker-compose.dev.yml up -d --force-recreate backend
```

Sin una clave válida de OpenWeather, el panel del clima no está disponible. El
simulador no necesita configuración adicional. Detenlo si vas a probar hardware
real sin lecturas sintéticas:

```powershell
docker compose --env-file .env.development.local -f docker-compose.dev.yml stop simulator
```

Para ver logs o detener el entorno:

```powershell
docker compose --env-file .env.development.local -f docker-compose.dev.yml logs -f
docker compose --env-file .env.development.local -f docker-compose.dev.yml down
```

Los datos se conservan al detener los servicios. `down -v` también elimina los
volúmenes de desarrollo y la base de datos.

## Producción

1. En la primera instalación, copia `.env.example` como `.env` en el servidor.
   No reemplaces un `.env` que ya contenga la configuración de producción.
2. Reemplaza todos los valores `REEMPLAZAR_*` por valores seguros. Configura
   `API_URL=/api` (para que Angular use el proxy Nginx) y, si el backend no es
   accesible como `backend` en la red de Compose, ajusta `BACKEND_URL`.
   Configura contraseñas únicas y asegúrate de que `POSTGRES_PASSWORD` y
   `DB_PASSWORD` coincidan.
3. Inicia o actualiza los servicios:

   Si las imágenes son privadas, inicia sesión antes de continuar:

   ```bash
   docker login ghcr.io
   ```

   ```bash
   docker compose --env-file .env -f docker-compose.yml up -d --wait --wait-timeout 120
   ```

   El backend aplica las migraciones al iniciar; antes de actualizar una
   instalación existente, realiza una copia de seguridad de PostgreSQL.

El broker MQTT incluido no requiere usuario, contraseña ni archivos auxiliares:
el backend y las placas se conectan directamente. Por eso, limita el puerto
`1883` en el firewall a la LAN/VPN de los dispositivos y no lo expongas a
Internet. Para conexiones desde redes no confiables se necesita una VPN o
configurar un broker con autenticación y TLS.

El workflow de CI ejecuta pruebas en pull requests y publica las imágenes en
pushes a `main` o a etiquetas `v*` ([workflow](./.github/workflows/ci-cd.yml)).
Publica etiquetas `latest`, de commit y de versión para los tags `v*`. Por
defecto Compose usa `latest`; para fijar una versión, configura
`BACKEND_IMAGE` y `FRONTEND_IMAGE` en `.env` con sus etiquetas, por ejemplo
`ghcr.io/aleisistan/clustercontrol-backend:v1.0.0`. Compose consulta las
imágenes en cada `up`. Producción no monta el código fuente ni lo recarga
automáticamente.

La aplicación queda disponible en el puerto `FRONTEND_HOST_PORT` (80 por
defecto). Nginx sirve el frontend y pasa `/api` y Socket.IO al backend por la
red interna. Producción no incluye pgAdmin, simulador, clusters de muestra ni
runner de pruebas industriales. La sección de estado de pruebas industriales y
sus consultas periódicas solo están habilitadas en desarrollo. El administrador
inicial se define mediante `INITIAL_ADMIN_USERNAME` y
`INITIAL_ADMIN_PASSWORD`.

## Clusters, dispositivos y cámaras

Los administradores crean clusters desde **Clusters**. El alta registra el
cluster y asigna su `deviceId`; no descubre ni conecta una placa automáticamente.
Para emparejar el dispositivo, configura ese identificador y el broker MQTT en
su firmware, y verifica que llegue telemetría. Consulta la
[guía de conexión de dispositivos](./docs/conectar-dispositivo-mqtt.md). Los
clusters de demostración se crean solo en desarrollo.

En el mismo menú se pueden asociar hasta dos cámaras a cada cluster, con nombre
y dirección IP o URL completa de stream. Cada registro ocupa el slot 1 o 2;
dos cámaras pueden compartir una IP si usan puertos o rutas distintas, por
ejemplo `http://192.168.2.228:8081/stream` y
`http://192.168.2.228:8082/stream`. Al actualizar una base existente, el
backend aplica las migraciones necesarias para permitir ambas cámaras por
cluster.

Para streams MJPEG con host IP, el backend comparte una conexión de cámara
entre los dashboards de esa instancia; las URL HLS con host IP se retransmiten
por proxy. Las URL con nombre de dominio se abren desde su origen y no usan el
relay compartido. No configures la cámara en una variable de entorno. Consulta
la [guía de cámaras](./docs/camera-stream-multicliente.md). Como alternativa,
un dispositivo que publique la IP de su cámara por MQTT puede crear o
actualizar ese registro.

Las aperturas de puerta detectadas en telemetría real pueden guardar una
captura en PostgreSQL. El dashboard muestra en línea las cuatro capturas más
recientes del período seleccionado y agrupa las anteriores en un desplegable;
consulta la [guía de cámaras](./docs/camera-stream-multicliente.md) para los
detalles.

## Hardware

Los esquemas y la placa están en [hardware/esp32/KiCad](./hardware/esp32/KiCad/)
y se describen en su [README](./hardware/esp32/KiCad/readme.md). El pinout,
los umbrales y la configuración del ESP32 están en la
[guía del firmware](./firmware/ClusterControl_ESP32/README.md).

## Pruebas

Para instalar dependencias, compilar y ejecutar pruebas unitarias, sigue los
README de [backend](./backend/README.md) y [frontend](./frontend/README.md).
Las pruebas industriales requieren el entorno de desarrollo; consulta su
[guía](./tests-industriales/README.md).

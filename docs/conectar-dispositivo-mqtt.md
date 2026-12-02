# Conectar una placa por MQTT

Crear un cluster en la web solo registra su nombre, ubicación y un `deviceId`.
No inicia una conexión remota ni instala firmware. La conexión aparece cuando
una placa configurada se conecta al mismo broker MQTT que escucha el backend y
publica telemetría válida con ese `deviceId`.

## 1. Crear el cluster y obtener el identificador

1. Inicia sesión como administrador y crea el cluster en **Clusters**.
2. Copia el `deviceId` que muestra el formulario después del alta. Es distinto
   del ID interno de la base de datos.
3. Usa ese mismo valor numérico en el firmware. No reutilices el ID de otro
   cluster: la telemetría se asocia buscando `deviceId`.

La pantalla informa el estado según la última telemetría real recibida:

- **Sin datos**: el backend aún no recibió una lectura del dispositivo.
- **Conectado**: recibió una lectura en los últimos 60 segundos.
- **Desconectado**: recibió datos anteriormente, pero lleva más de 60 segundos
  sin recibirlos.

El estado se actualiza cada 15 segundos. El simulador de desarrollo publica
datos sintéticos y no cuenta como conexión de una placa física.

## 2. Preparar el servidor y el broker

El backend y Mosquitto deben estar en ejecución y compartir la misma instancia
del broker. En Docker Compose, el backend se conecta internamente a
`mosquitto:1883`. Una placa fuera de Docker no puede usar ese nombre: debe usar
una IP o DNS del servidor que sea alcanzable desde su red.

### Desarrollo

Sigue los pasos de desarrollo del [README principal](../README.MD#desarrollo).
El Compose de desarrollo expone Mosquitto en el puerto del host definido por
`MQTT_HOST_PORT` (1884 por defecto) y permite conexiones anónimas. El broker
sigue usando internamente el puerto `1883`. Es solo para una red local de
confianza y pruebas; detén el simulador si no quieres mezclar lecturas
sintéticas con las físicas.

Desde la placa usa:

- `MQTT_HOST`: IP/DNS LAN del equipo que ejecuta Docker.
- `MQTT_PORT`: `MQTT_HOST_PORT` del host; por defecto `1884` en desarrollo y
  `1883` en producción.
- No uses `localhost` (sería la propia placa) ni `mosquitto` (solo resuelve
  dentro de la red Docker).

Permite ese puerto en el firewall del servidor solo desde la red/VPN que lo
necesite. No hagas port-forward de un broker anónimo a Internet.

### Producción

El broker de Compose permite conexiones anónimas en ambos entornos para que no
haya que generar hashes ni sincronizar contraseñas entre `.env` y firmware.
El backend y las placas no requieren usuario ni contraseña. El backend usa el
puerto interno `1883`; en producción, la placa se conecta al puerto publicado
por `MQTT_HOST_PORT` (1883 por defecto).

Esta configuración no cifra ni autentica el tráfico MQTT. Limita el firewall
del servidor a la LAN/VPN de los dispositivos y no expongas el puerto a
Internet. Para redes no confiables, usa una VPN o configura un broker con
autenticación y TLS.

## 3. Configurar el firmware y la placa

Sigue el [README del firmware](../firmware/ClusterControl_ESP32/README.md) para
crear `config.h`, compilar y cargar la placa. Para asociarla al sistema,
configura estos valores:

```cpp
#define WIFI_SSID "nombre-de-la-red"
#define WIFI_PASSWORD "clave-wifi"
#define MQTT_HOST "IP_O_DNS_DEL_SERVIDOR"
#define MQTT_PORT 1884 // Desarrollo; usa 1883 en producción por defecto
#define MQTT_USERNAME ""
#define MQTT_PASSWORD ""
#define DEVICE_ID "ID_NUMERICO_DEL_CLUSTER"
```

Los valores de ejemplo no requieren autenticación. No subas `config.h` ni las
credenciales Wi-Fi al repositorio.

Si hay una cámara con IP fija, define `CAMERA_IP`; el dispositivo anuncia su
IP en `datacenter/camera/ip` al conectarse. Si no hay cámara, deja el valor
vacío.

## 4. Verificar el flujo

La placa publica un objeto JSON cada 15 segundos en
`datacenter/ambiente`. Debe incluir un `deviceId` numérico igual al asignado y
los campos `temp1`, `temp2`, `hum1`, `hum2`, `extractor`, `aire`, `puerta` y
`luzEncendida`. El backend valida el mensaje, busca el cluster por `deviceId`,
guarda la telemetría y actualiza la última conexión.

Si no cambia el estado:

1. Revisa el monitor serie para confirmar que ESP32 se conectó a Wi-Fi y MQTT.
2. Confirma que `MQTT_HOST` es alcanzable desde la red de la placa y que
   `MQTT_PORT` coincide con el puerto publicado por Compose.
3. Comprueba los logs de `mosquitto` y `backend` y que el backend indique MQTT
   conectado.
4. Verifica que `DEVICE_ID` sea el del cluster y que las lecturas tengan tipos y
   rangos válidos. El backend ignora identificadores desconocidos.

Un mensaje MQTT correcto confirma transporte y asociación lógica; no garantiza
que los sensores o actuadores estén cableados correctamente.

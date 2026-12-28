BEGIN;
CREATE UNIQUE INDEX "Incident_serviceId_clientSideId_key"
ON "Incident" ("serviceId", "clientSideId");
DROP INDEX "Incident_clientSideId_key";
COMMIT;

-- Additive predefined platform permissions. No school assignments or user data are changed.
INSERT INTO "Permission" (id,code,module,action,"createdAt","updatedAt")
SELECT 'platform-permission-' || code,code,'platform',split_part(code,'.',3),NOW(),NOW()
FROM (
 SELECT 'platform.' || g || '.' || a AS code FROM unnest(ARRAY['dashboard','schools','subscriptions','curriculum','notifications','support','users','settings','audit','health']) g CROSS JOIN unnest(ARRAY['view','manage']) a
 UNION ALL SELECT 'platform.people.' || p FROM unnest(ARRAY['statistics','students','parents','teachers','staff','administrators','contacts']) p
) codes ON CONFLICT (code) DO NOTHING;
INSERT INTO "Role" (id,"schoolId",name,code,"isSystem","isActive","createdAt","updatedAt")
SELECT 'platform-role-' || code,NULL,replace(code,'_',' '),code,true,true,NOW(),NOW()
FROM unnest(ARRAY['SUPER_ADMIN','PLATFORM_ADMIN','CURRICULUM_ADMIN','SUPPORT_ADMIN','READ_ONLY_ADMIN']) AS predefined(code)
WHERE NOT EXISTS (SELECT 1 FROM "Role" r WHERE r."schoolId" IS NULL AND r.code=predefined.code);
INSERT INTO "RolePermission" ("roleId","permissionId")
SELECT r.id,p.id FROM "Role" r CROSS JOIN "Permission" p
WHERE r."schoolId" IS NULL AND p.module='platform' AND (
 r.code='SUPER_ADMIN'
 OR (r.code='PLATFORM_ADMIN' AND p.code NOT LIKE 'platform.users.%' AND p.code <> 'platform.people.contacts')
 OR (r.code='READ_ONLY_ADMIN' AND (p.code LIKE '%.view' OR (p.code LIKE 'platform.people.%' AND p.code <> 'platform.people.contacts')))
 OR (r.code='CURRICULUM_ADMIN' AND p.code IN ('platform.dashboard.view','platform.curriculum.view','platform.curriculum.manage'))
 OR (r.code='SUPPORT_ADMIN' AND p.code IN ('platform.dashboard.view','platform.schools.view','platform.support.view','platform.support.manage','platform.people.statistics','platform.people.parents','platform.people.teachers','platform.people.staff','platform.people.administrators','platform.people.contacts'))
) ON CONFLICT DO NOTHING;
CREATE INDEX IF NOT EXISTS "User_createdAt_id_idx" ON "User" ("createdAt",id);
CREATE INDEX IF NOT EXISTS "User_status_createdAt_idx" ON "User" (status,"createdAt");


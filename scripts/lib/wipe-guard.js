/**
 * Guard for `seed.js --mode=fresh`, which deletes every brand, benefit and
 * user membership. A local database can be wiped freely. Any other database
 * needs its host name typed in --confirm-wipe, so a DATABASE_URL that points
 * at production by mistake is refused.
 */

// `db` is the database service in compose.yml
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', 'db']);

function databaseHost(databaseUrl) {
  try {
    const url = new URL(databaseUrl);
    // pg connects to the last ?host= instead of the host in the address
    return url.searchParams.getAll('host').at(-1) || url.hostname;
  } catch {
    return '';
  }
}

function assertWipeAllowed(databaseUrl, confirmedHost) {
  const host = databaseHost(databaseUrl);
  if (!host) {
    throw new Error(
      'Refusing --mode=fresh: could not read the database host from DATABASE_URL.'
    );
  }
  if (LOCAL_HOSTS.has(host) || confirmedHost === host) return;

  throw new Error(
    `Refusing --mode=fresh: ${host} is not a local database. ` +
      'This deletes every brand, benefit and user membership in it. ' +
      'Use --mode=upsert to update without deleting. If you are sure this is ' +
      'not the live database, add --confirm-wipe=<host> with the host above.'
  );
}

module.exports = { assertWipeAllowed };

import { Link } from "react-router";
import { Notice, PageHeader } from "@opusprojects/ui";
import { SecretsPanel, SignInPanels } from "@opusprojects/console";
import { useCredentials, useSettings } from "../api";
import { ICONS } from "../icons";

export function ConfigPage() {
  const settings = useSettings();
  const credentials = useCredentials();
  return (
    <>
      <PageHeader
        icon={ICONS.config}
        title="Configuration"
        description="How this instance is set up."
      />
      {settings.isError && (
        <Notice title="Could not load the settings">
          {settings.error.message}
        </Notice>
      )}
      {settings.data && (
        <SignInPanels
          ldapOn
          ldap={settings.data.ldap}
          apiKeys={settings.data.api_keys}
          bindAccountLink={(id, className) => (
            <Link to={`/credentials/${id}`} className={className}>
              {id}
            </Link>
          )}
          ldapDocs="its documentation"
        />
      )}
      <SecretsPanel
        vaults={(credentials.data ?? []).flatMap((c) =>
          c.vault_connection
            ? [
                {
                  id: c.id,
                  name: c.title,
                  address: c.vault_connection.address,
                  cache_ttl_seconds: c.vault_connection.cache_ttl_seconds,
                },
              ]
            : [],
        )}
        secrets={{}}
        loading={credentials.isPending}
        error={credentials.error?.message}
      />
    </>
  );
}

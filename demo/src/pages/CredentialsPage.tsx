import { useParams } from "react-router";
import {
  DetailTitle,
  Notice,
  PageHeader,
  SkeletonSummary,
} from "@opusprojects/ui";
import {
  CredentialOverview,
  CredentialsPage as Page,
  describeUsers,
} from "@opusprojects/console";
import { useCredential, useCredentials } from "../api";
import { ICONS } from "../icons";

export function CredentialsPage() {
  return (
    <Page
      query={useCredentials()}
      view={(credential) => credential}
      icon={ICONS.credentials}
      description="What the service signs in with. Never the secrets themselves."
      placeholder="Name or variable"
      empty="A real app says here where to declare one."
    />
  );
}

export function CredentialPage() {
  const { id = "" } = useParams();
  const credential = useCredential(id);
  return (
    <>
      <PageHeader
        icon={ICONS.credentials}
        title={
          <DetailTitle section="Credentials" to="/credentials">
            {id}
          </DetailTitle>
        }
        description={credential.data?.description}
      />
      {credential.isPending && <SkeletonSummary />}
      {credential.isError && (
        <Notice title="Could not load the credential">
          {credential.error.message}
        </Notice>
      )}
      {credential.data && (
        <CredentialOverview
          credential={credential.data}
          users={credential.data.users}
          usedBy={describeUsers(
            [[credential.data.users, ["project", "projects"]]],
            credential.data.used_by.ldap,
          )}
          hints={{
            type: "What kind of secret it is.",
            secretKeys: "The names of its values.",
            usedBy: "What stops working without it.",
          }}
        />
      )}
    </>
  );
}

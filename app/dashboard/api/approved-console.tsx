"use client";

import { useState } from "react";

import { Card } from "../_components/ui";
import KeysPanel from "./keys-panel";
import Playground from "./playground";
import type { ApiKey } from "./types";

// Holds the freshly created key in memory only, so the playground can prefill it.
export default function ApprovedConsole({ initialKeys }: { initialKeys: ApiKey[] }) {
  const [createdKey, setCreatedKey] = useState("");
  return (
    <>
      <Card>
        <KeysPanel initialKeys={initialKeys} onKeyCreated={setCreatedKey} />
      </Card>
      <Card>
        <Playground prefilledKey={createdKey} />
      </Card>
    </>
  );
}

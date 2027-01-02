from datetime import date
from .http import Blocked


def authorize(source):
    policy = source.get("policy", {})
    if policy.get("status") != "approved":
        raise Blocked(policy.get("reason", "no documented decision"))
    if (
        not all(
            policy.get(k)
            for k in ["reason", "checked", "license", "evidence", "expires"]
        )
        or policy.get("scope") != source["url"]
    ):
        raise Blocked("incomplete or mismatched approval")
    if (
        not date.fromisoformat(policy["checked"])
        <= date.today()
        <= date.fromisoformat(policy["expires"])
    ):
        raise Blocked("review outside validity window")
    return policy

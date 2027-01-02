"""One shared governor per origin. No implicit redirects or cross-domain crawling."""

import hashlib
import threading
import time
from urllib.parse import urlsplit

import requests
from protego import Protego

AGENT = "TelevetDirectoryResearch"
UA = AGENT + "/2.0 (+https://www.televet.co)"


class Blocked(Exception):
    pass


class Origin:
    def __init__(self, base, concurrency=1, delay=2):
        self.base = base
        self.lock = threading.RLock()
        self.slots = threading.BoundedSemaphore(concurrency)
        self.delay = delay
        self.next = 0
        self.rules = None
        self.stop = None
        self.robots = {}

    def request(self, url, **kwargs):
        headers = {**kwargs.pop("headers", {}), "User-Agent": UA}
        with self.slots:
            for attempt in range(4):
                with self.lock:
                    if self.stop:
                        raise Blocked(self.stop)
                    time.sleep(max(0, self.next - time.monotonic()))
                    self.next = time.monotonic() + self.delay
                try:
                    r = requests.get(
                        url,
                        headers=headers,
                        allow_redirects=False,
                        timeout=(10, 60),
                        stream=True,
                        **kwargs,
                    )
                    if (
                        r.status_code in (401, 403, 429, 451)
                        or "Retry-After" in r.headers
                    ):
                        self.stop = f"HTTP {r.status_code} retry-after={r.headers.get('Retry-After')}"
                        r.close()
                        raise Blocked(self.stop)
                    if r.status_code < 500 or attempt == 3:
                        return r
                    r.close()
                except (requests.Timeout, requests.ConnectionError):
                    if attempt == 3:
                        raise
                time.sleep(2**attempt)

    def check(self, url):
        if origin(url) != self.base:
            raise Blocked("external origin")
        with self.lock:
            if self.rules is None:
                with self.request(self.base + "/robots.txt") as r:
                    require(r, (200, 404))
                    raw = read(r) if r.status_code == 200 else b""
                    if b"<html" in raw.lower():
                        raise Blocked("robots HTML")
                    self.robots = dict(
                        status=r.status_code, digest=hashlib.sha256(raw).hexdigest()
                    )
                    rp = Protego.parse(raw.decode("utf-8-sig", errors="replace"))
                    self.delay = max(self.delay, rp.crawl_delay(AGENT) or 0)
                    rate = rp.request_rate(AGENT)
                    if rate:
                        self.delay = max(self.delay, rate.seconds / rate.requests)
                    self.robots.update(
                        delay=self.delay, sitemaps=list(rp.sitemaps)[:10]
                    )
                    if rp.visit_time(AGENT):
                        self.stop = "visit time requires review"
                    self.rules = rp
            if self.stop or not self.rules.can_fetch(url, AGENT):
                raise Blocked(self.stop or "robots denied " + url)

    def get(self, url, **kwargs):
        self.check(url)
        with self.request(url, **kwargs) as r:
            require(r)
            return read(r)


def origin(url):
    p = urlsplit(url)
    if p.scheme != "https" or not p.hostname or p.username or p.port:
        raise Blocked("invalid HTTPS origin")
    return "https://" + p.netloc


def read(response, limit=12_000_000):
    data = bytearray()
    for chunk in response.iter_content(65536):
        data.extend(chunk)
        if len(data) > limit:
            raise Blocked("response too large")
    if any(
        x in data.lower()
        for x in (b"cf-chl-", b"<title>captcha", b"<title>just a moment")
    ):
        raise Blocked("access challenge")
    return bytes(data)


def require(r, codes=(200,)):
    if r.status_code not in codes:
        raise Blocked(
            f"HTTP {r.status_code} {r.headers.get('Location', '').split('?')[0]}"
        )


class Clients:
    def __init__(self):
        self.items = {}
        self.lock = threading.Lock()

    def for_source(self, s):
        base = origin(s["url"])
        with self.lock:
            if base not in self.items:
                self.items[base] = Origin(
                    base, s.get("concurrency", 1), s.get("delay", 2)
                )
            return self.items[base]

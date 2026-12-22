#!/usr/bin/env python3
"""Lists Google Merchant Center problems for Black Arrow 3D (account 5863134037).

Uses the admin sign-in saved on this PC (C:/Users/Afzal/.secrets/merchant-token.json,
never in the repo). Prints item issues of our own feed (feed label SA) grouped by problem,
plus how many items are approved / pending / disapproved.

Usage: python scripts/merchant_issues.py
"""
import collections
import sys
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import AuthorizedSession, Request

TOKEN = r'C:/Users/Afzal/.secrets/merchant-token.json'
ACC = 'accounts/5863134037'
API = 'https://merchantapi.googleapis.com/'


def session():
    c = Credentials.from_authorized_user_file(TOKEN)
    if not c.valid:
        c.refresh(Request())
        open(TOKEN, 'w').write(c.to_json())
    return AuthorizedSession(c)


def main():
    s = session()
    prods, tok = [], None
    while True:
        r = s.get(API + 'products/v1/' + ACC + '/products',
                  params={'pageSize': 250, **({'pageToken': tok} if tok else {})})
        r.raise_for_status()
        d = r.json()
        prods += d.get('products', [])
        tok = d.get('nextPageToken')
        if not tok:
            break
    state = collections.Counter()
    issues = collections.defaultdict(list)
    for p in prods:
        src = p.get('dataSource', '').split('/')[-1]
        ps = p.get('productStatus', {})
        for dest in ps.get('destinationStatuses', []):
            for k in ('approvedCountries', 'pendingCountries', 'disapprovedCountries'):
                if 'SA' in (dest.get(k) or []):
                    state[(src, k.replace('Countries', ''))] += 1
        for i in ps.get('itemLevelIssues', []):
            if 'SA' in (i.get('applicableCountries') or ['SA']):
                issues[(src, i.get('severity'), i.get('code'), i.get('description'))].append(p.get('offerId'))
    print('Products in Merchant Center:', len(prods))
    for k, v in sorted(state.items()):
        print('  source %s %-11s %d' % (k[0], k[1], v))
    print('Issues (Saudi Arabia):' if issues else 'No issues for Saudi Arabia.')
    for k, ids in sorted(issues.items(), key=lambda kv: -len(kv[1])):
        print('  [%s] %s %s x%d: %s' % (k[0], k[1], k[3], len(ids), ', '.join(sorted(set(ids))[:8])))


if __name__ == '__main__':
    sys.exit(main())

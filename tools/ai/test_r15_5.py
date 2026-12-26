import unittest
from collections import Counter

from r15_5 import OUT, BESRA, classify_status, read_csv, r12


class Inventory(unittest.TestCase):
    def test_status(self):
        self.assertEqual(classify_status('A b',True,True,1,1),'Insufficient evaluation photographs')
        self.assertEqual(classify_status('A b',True,False,0,0),'Untested')
        self.assertEqual(classify_status('A b',False,False,0,0),'Unavailable or ineligible')
        self.assertEqual(classify_status('Terpsiphone affinis',True,True,7,6),
                         'Taxonomic identification uncertainty')

    @unittest.skipUnless((OUT/'summary.json').exists(),'Requires frozen R15.5')
    def test_artifacts(self):
        summary = r12.read(OUT/'summary.json')
        r12.verify(OUT/'manifest.json',summary['manifestSha256'])
        for doc in (summary,r12.read(OUT/'manifest.json')):
            for name,digest in doc['sha256'].items():
                r12.verify(OUT/name,digest)
        inventory = read_csv(OUT/'bySpecies.csv')
        self.assertEqual(len({r['uuid'] for r in inventory}),711)
        self.assertEqual(sum(r['eligible']=='True' for r in inventory),625)
        self.assertEqual(sum(r['optionalEligible']=='True' for r in inventory),675)
        besra = next(r for r in inventory if r['uuid']==BESRA)
        self.assertEqual((besra['eligible'],besra['optionalEligible'],besra['publishedIndex']),
                         ('False','True','340984'))
        self.assertEqual(sum(int(r['errors']) for r in inventory),41)
        rows = read_csv(OUT/'failed-cases.csv')
        self.assertEqual(Counter(r['group'] for r in rows),dict(unflagged=41,flagged=21))
        self.assertEqual([sum(int(r['rank'])<=k for r in rows if r['group']=='unflagged')
                          for k in (3,5,10,20)], [34,39,41,41])
        self.assertEqual(sum(int(r['count']) for r in read_csv(OUT/'confusion-pairs.csv')
                             if r['view']=='primary'),41)

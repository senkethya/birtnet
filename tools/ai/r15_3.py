"""R15.3 offline text controls and separate canonical extension. Run from repository root."""
import csv
import hashlib
import json
import platform
from collections import Counter
from importlib.metadata import version

import numpy as np

import r12
from r15_2 import TREE, require

ROOT = r12.AI / 'outputs'
BASE = ROOT / 'r15.2'
OUT = ROOT / 'r15.3'
INPUT = OUT / 'inputs'
CONFIG = 'R15.3-coverage-extension.json'
COMMIT = 'f8c9cb97059c2af340ca6ccf594bbf6f74d7eabb'
PINS = {
    CONFIG: '02701a0a05cdb57271e416601911110ef2ae2eb555f777667a4bdfb452d19e0b',
    'templates.py': '2efff8972660974522614c4843dbcd8cc353519041f546c9b93d52ddb5db7786',
    'make_txt_embedding.py': '139e47f551178bea94a7fb7caab38279daa8d89e5f065c85dee78f764034ac72',
}
CONTROLS = [347949, 342862, 351611, 348731, 350398, 340955, 341217, 346650,
            344784, 342515, 343040, 343607]
# Literal rendering of the single template in the checksum-pinned templates.py.
TEMPLATES = ['an image of {c}.']


def save(name, data):
    (OUT/name).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf8')


def table(name, rows):
    with (OUT/name).open('w', newline='', encoding='utf-8-sig') as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0])
        writer.writeheader()
        for row in rows:
            writer.writerow({k: json.dumps(v, ensure_ascii=False) if isinstance(v, (list, dict)) else v
                             for k, v in row.items()})


def sha(data):
    return hashlib.sha256(data).hexdigest()


def validate(master, region, published, records, held):
    taxa = {b['id']: b for level in ['orders','families','genera','species'] for b in master[level]}
    ids = {b['id'] for b in master['species']}
    old = {r['id'] for r in published}
    new = {r['speciesId'] for r in records}
    require(master['datasetVersion'] == '0.2.3' and len(ids) == 711 and
            len(old) == len(published) == 674 and len(records) == len(new) == 37 and
            new == held == ids-old and not new & old and new | old == ids, 'UUID coverage')
    require(len({r['index'] for r in published}) == 674, 'Repeated published index')
    groups = ['verifiedRecorded','potentialOnly','potentialListed','unsupported','unresolved']
    policy = {uid:g for g in groups for uid in region[g]}
    require(policy.keys() == ids and [len(region[g]) for g in groups] == [626,44,5,23,13], 'Policy')
    for r in records:
        uid = r['speciesId']
        b = taxa[uid]
        genus = taxa[b['genusId']]
        family = taxa[genus['familyId']]
        order = taxa[family['orderId']]
        lineage = ['Animalia', 'Chordata', 'Aves', order['scientificName'], family['scientificName'],
                   genus['scientificName'], b['scientificName'].split()[1]]
        keys = 'kingdom phylum class order family genus speciesEpithet'.split()
        require(all(b[k] == r[k] for k in ['englishName','scientificName','occurrenceStatus']) and
                b['externalReferences']['ebirdCode'] == r['ebirdCode'] and
                dict(zip(keys, lineage)) == r['canonicalTaxonomy'] and
                r['officialStyleInput'] == [lineage, b['englishName']] and
                r['regionalPolicy'] == policy[uid] and r['defaultEligible'] == (policy[uid]=='verifiedRecorded')
                and r['selectedPublishedIndex'] is None and
                r['r153Disposition'] == 'generate_canonical_experimental', uid)
    require(Counter(policy[i] for i in new) == dict(verifiedRecorded=25, potentialOnly=4,
                                                   unsupported=2, unresolved=6), 'Generated policy')


def prompts(label):
    lineage, common = label
    name = ' '.join(lineage) + (' with common name ' + common if common else '')
    return [t.format(c=name) for t in TEMPLATES]


def lengths(tokenizer, texts):
    counts = [len(tokenizer.encode(text))+2 for text in texts]
    require(max(counts) <= tokenizer.context_length == 77, 'Would truncate prompt')
    return counts


def generate(experimental=False):
    import identify
    from identify import torch, open_clip
    for name, pin in PINS.items():
        r12.verify(INPUT/name, pin)
    r12.verify(BASE/'manifest.json','e8ebdf40257e1132be3c73af4f12690b8386a32f0da4f9953c5c23ef20a40bf1')
    base = r12.read(BASE/'manifest.json')
    for name, digest in base['sha256'].items():
        r12.verify(BASE/name, digest)
    config = r12.read(INPUT/CONFIG)
    pack = r12.read(BASE/'official.json')
    require(pack['model'] == identify.REVISION == config['model']['revision'] == r12.MODEL and
            pack['tree'] == config['model']['publishedDatasetRevision'] == r12.TREE, 'Revision')
    records = config['records']
    held = {r['speciesId'] for r in r12.read(BASE/'diff.json') if r['decision']=='held'}
    validate(r12.read(BASE/'master/birds.json'), r12.read(BASE/'occurrence/cambodia.json'),
             pack['rows'], records, held)
    for name, digest in r12.FILES.items():
        r12.verify(TREE/name, digest)
    names = r12.read(TREE/'txt_emb_species.json')
    published = np.load(TREE/'txt_emb_species.npy', mmap_mode='r')
    require(published.shape == (768, len(names)) == (768,867455), 'Published dimensions')
    indices = [r['index'] for r in pack['rows']]
    require((BASE/'official.f32').read_bytes() == published[:,indices].T.tobytes(), 'Base bytes')
    checkpoint = identify.verify_model(identify.MODEL_DIR)
    source = f'local-dir:{identify.MODEL_DIR}'
    model = open_clip.create_model(source, device='cuda', precision='fp32', require_pretrained=True).eval()
    tokenizer = open_clip.get_tokenizer(source)
    legacy = open_clip.get_tokenizer('ViT-L-14')

    @torch.inference_mode()
    def encode(labels):
        texts = [text for label in labels for text in prompts(label)]
        counts = lengths(tokenizer, texts)
        tokens = tokenizer(texts)
        require(torch.equal(tokens, legacy(texts)), 'Tokenizer mismatch')
        features = model.encode_text(tokens.cuda()).reshape(len(labels),len(TEMPLATES),768)
        mean = torch.nn.functional.normalize(features, dim=2).mean(dim=1)
        matrix = (mean/mean.norm(dim=1, keepdim=True)).cpu().numpy().astype('<f4')
        require(np.all(np.isfinite(matrix)) and np.allclose(np.linalg.norm(matrix,axis=1),1,rtol=0,atol=1e-6),
                'Invalid text vector')
        return matrix, counts

    controls, counts = encode([names[i] for i in CONTROLS])
    checks = []
    for i, v, n in zip(CONTROLS, controls, counts, strict=True):
        target = published[:,i]
        a, b = v.astype(float), target.astype(float)
        checks.append(dict(index=i, input=names[i], tokens=n, dimensions=len(v), norm=float(np.linalg.norm(a)),
                           cosine=float(a@b/(np.linalg.norm(a)*np.linalg.norm(b))),
                           maxAbs=float(np.max(abs(a-b))), publishedSha256=sha(target.tobytes())))
    table('controls.csv', checks)
    print('Control cosines', [x['cosine'] for x in checks], flush=True)
    parity = all(x['cosine'] >= .99999 for x in checks)
    save('control-status.json', dict(passed=parity, threshold=.99999, checks=checks))
    if not parity:
        require(experimental, 'Control mismatch. Stopped before extension.')
        print('EXPERIMENTAL ONLY: published control parity failed.')
    variant = 'P1' if parity else 'P1-experimental'
    matrix, counts = encode([r['officialStyleInput'] for r in records])
    require(len(set(map(bytes, matrix))) == len(records), 'Duplicate generated vector')
    generated, probes = [], []
    for offset, (r, v, n) in enumerate(zip(records, matrix, counts, strict=True)):
        label = r['officialStyleInput']
        generated.append(dict(id=r['speciesId'], scientificName=r['scientificName'], englishName=r['englishName'],
                              variant=variant, index=None, offset=offset, source='generated_canonical', input=label,
                              prompts=prompts(label), tokens=n, templates=TEMPLATES, generator=COMMIT,
                              model=r12.MODEL, sha256=sha(v.tobytes()), policy=r['regionalPolicy']))
        for lead in r['publishedCandidates'] or [None]:
            if lead:
                lineage, common = names[lead['index']]
                require(' > '.join(lineage)==lead['lineage'] and common==lead['common'], 'Probe mismatch')
            probes.append(dict(id=r['speciesId'], species=r['scientificName'], index=lead and lead['index'],
                               published=lead and lead['name'], common=lead and lead['common'],
                               selected=False, reason=r['holdReason']))
    table('published-probes.csv', probes)
    provenance = [dict(id=r['id'], scientificName=r['scientificName'], englishName=None, index=r['index'],
                       variant='P0', offset=i, source='published', input=names[r['index']], prompts=None, tokens=None,
                       templates=None, generator=None, model=r12.MODEL,
                       sha256=sha(published[:,r['index']].tobytes()), policy=None)
                  for i,r in enumerate(pack['rows'])] + generated
    save('embedding-provenance.json', provenance)
    table('embedding-provenance.csv', provenance)
    (OUT/'extension.f32').write_bytes(matrix.tobytes())
    save('manifest.json', dict(version='R15.3', variant=variant, publishedParity=parity, threshold=.99999, base=base['sha256'], pins=PINS, model=r12.MODEL,
         tree=r12.TREE, treeFiles=r12.FILES, checkpoint=checkpoint, generator=COMMIT, templates=TEMPLATES,
         dependencies={p:version(p) for p in ['torch','open_clip_torch','numpy','torchvision','ftfy','regex','tqdm']},
         python=platform.python_version(), gpu=torch.cuda.get_device_name(), cuda=torch.version.cuda,
         tokenizer=type(tokenizer).__name__, precision='fp32', shape=list(matrix.shape), dtype='<f4',
         extensionSha256=sha(matrix.tobytes()), controls=checks, minTokens=min(counts), maxTokens=max(counts),
         truncated=0, rows=generated))
    print(variant, matrix.shape, min(counts), max(counts), sha(matrix.tobytes()))


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--experimental', action='store_true',
                        help='Allow separately labelled research output after a failed parity check.')
    generate(parser.parse_args().experimental)

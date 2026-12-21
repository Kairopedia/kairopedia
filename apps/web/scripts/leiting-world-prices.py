# /// script
# dependencies = ["UnityPy==1.25.2", "protobuf>=5,<7"]
# ///
"""uv run apps/web/scripts/leiting-world-prices.py game.apk > world.json

Read offline base prices only. Server promotions and entitlements are not in this snapshot.
"""

import argparse
import json
from pathlib import Path
from zipfile import ZipFile

import UnityPy
from google.protobuf.empty_pb2 import Empty
from google.protobuf.unknown_fields import UnknownFieldSet


def fields(blob):
    # The client ships protobuf data without .proto files. Preserve repeated fields.
    return UnknownFieldSet(Empty.FromString(blob))


def one(message, number, default=None):
    values = [field.data for field in message if field.field_number == number]
    if not values and default is not None:
        return default
    value, = values
    return value


def read_catalog(apk):
    bundle = UnityPy.load(apk.read('assets/AppRes/config.unity3d'))
    tables = {}
    for obj in bundle.objects:
        if obj.type.name == 'TextAsset':
            asset = obj.read()
            tables[asset.m_Name] = asset.m_Script.encode('utf-8', 'surrogateescape')

    def records(name):
        for field in fields(tables[name + 'ConfigCategory']):
            if field.field_number == 1:
                yield fields(field.data)

    coin, = [one(row, 2) for row in records('Item') if one(row, 3) == '开罗币'.encode()]
    rates = []
    for row in records('Recharge'):
        if one(row, 5) == 2:  # Currency top-ups, not passports.
            reward = fields(one(row, 8))
            if one(reward, 1) != coin or one(row, 4) != 100 * one(reward, 2):
                raise ValueError('Review the Kairo coin exchange rate')
            rates.append(one(reward, 2))
    if not rates:
        raise ValueError('Missing currency top-ups')

    games_dir = Path(__file__).resolve().parents[3] / 'packages/data/games'
    ids = {json.loads(path.read_text())['names']['zh-Hans']: path.parent.name
           for path in games_dir.glob('*/game.json')}
    ids.update({'打造吧高尔夫之森': 'forest-golf-planner', '创意汉堡店物语': 'burger-bistro-story'})
    packaged = {p.split('/')[2] for p in apk.namelist()
                if p.startswith('assets/Game/') and p.endswith('/version.txt')}
    games, unmatched = [], []
    for row in records('MiniGame'):
        key = one(row, 3).decode()
        title = one(row, 5).decode()
        item = {'game': ids.get(title), 'title': title, 'id': one(row, 2), 'key': key}
        if key not in packaged:
            unmatched.append(item)
            continue
        packaged.remove(key)
        item['version'] = apk.read(f'assets/Game/{key}/version.txt').decode().splitlines()[-1]
        cost = one(row, 10, b'')
        flags = one(row, 8), one(row, 9)
        if cost and flags == (0, 0):
            price = fields(cost)
            if one(price, 1) != coin or one(price, 2) <= 0:
                raise ValueError(f'Unexpected price for {title}')
            item.update(status='paid', coins=one(price, 2), baseCNY=one(price, 2))
        elif not cost and flags == (1, 1):
            item.update(status='free_with_iap', baseCNY=0)
        else:
            raise ValueError(f'Unknown purchase model for {title}')
        games.append(item)
    if packaged or not games:
        raise ValueError(f'Game directory and configuration disagree: {packaged}')
    return {'resourceVersion': apk.read('assets/AppRes/ResVersion.txt').decode().strip(),
            'coinTopUpsCNY': sorted(rates), 'games': games, 'configOnly': unmatched}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', type=Path)
    with ZipFile(parser.parse_args().apk) as archive:
        print(json.dumps(read_catalog(archive), ensure_ascii=False, indent=2))

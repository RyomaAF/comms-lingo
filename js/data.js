/* Clutch Lingo — phrase data
 * P(id, cat, en, ja, jaRead, ko, koKana, note?, extra?)
 *   jaRead : 読み（かな）。ja と同じなら null
 *   koKana : 韓国語の発音をカタカナで表した目安
 *   note   : [日本語, 한국어, English]
 *   extra  : { koSay, jaSay } 略語などを読み上げ用に展開した文字列
 *            { jaPron } 助詞「は」など、表記と発音が違うときの発音用かな
 * T(cat, en, ja, jaRead, ko, koKana)  用語（エージェント・武器・マップ）
 */
(function () {
  'use strict';

  const P = (id, cat, en, ja, jaRead, ko, koKana, note, extra) =>
    Object.assign(
      { id, cat, en, ja, jaRead: jaRead || ja, ko, koKana,
        note: note ? { ja: note[0], ko: note[1], en: note[2] } : null },
      extra || {}
    );
  const T = (cat, en, ja, jaRead, ko, koKana) =>
    P(cat + '-' + en.toLowerCase().replace(/[^a-z0-9]+/g, ''), cat, en, ja, jaRead, ko, koKana);

  const cats = [
    { id: 'basic',    icon: '👋', ja: 'あいさつ・マナー', ko: '인사·매너',     en: 'Greetings' },
    { id: 'callout',  icon: '📢', ja: 'コールアウト',     ko: '콜아웃',        en: 'Callouts' },
    { id: 'tactics',  icon: '🧭', ja: '作戦・指示',       ko: '작전·지시',     en: 'Tactics' },
    { id: 'spike',    icon: '💣', ja: 'スパイク',         ko: '스파이크',      en: 'Spike' },
    { id: 'economy',  icon: '💰', ja: '経済・購入',       ko: '경제·구매',     en: 'Economy' },
    { id: 'ability',  icon: '✨', ja: 'スキル・ウルト',   ko: '스킬·궁극기',   en: 'Abilities' },
    { id: 'place',    icon: '📍', ja: '場所',             ko: '위치',          en: 'Positions' },
    { id: 'reaction', icon: '🔥', ja: 'リアクション',     ko: '리액션',        en: 'Reactions' },
    { id: 'chat',     icon: '💬', ja: 'チャット略語',     ko: '채팅 줄임말',   en: 'Chat slang' },
    { id: 'agent',    icon: '🦸', ja: 'エージェント',     ko: '요원',          en: 'Agents' },
    { id: 'weapon',   icon: '🔫', ja: '武器',             ko: '무기',          en: 'Weapons' },
    { id: 'map',      icon: '🗺️', ja: 'マップ',           ko: '맵',            en: 'Maps' }
  ];

  const items = [
    /* ---------- basic ---------- */
    P('b-hello', 'basic', 'Hello!', 'こんにちは！', null, '안녕하세요!', 'アンニョンハセヨ!',
      ['「は」は助詞なので「わ」と発音する。', '「は」는 조사라서 「わ(와)」로 발음해요.', 'The particle は is pronounced "wa".'], { jaPron: 'こんにちわ！' }),
    P('b-glhf', 'basic', 'Let\'s have a good game', 'よろしくお願いします', 'よろしくおねがいします', '잘 부탁드려요', 'チャル プタットゥリョヨ',
      ['試合開始時の定番。チャットでは「よろ」とも。', '경기 시작할 때 쓰는 인사. 채팅에서는 「よろ」라고 줄이기도 해요.', 'Standard greeting at match start. Often shortened to 「よろ」 in chat.']),
    P('b-gg', 'basic', 'Good game / Thanks for playing', 'お疲れ様でした', 'おつかれさまでした', '수고하셨습니다', 'スゴハショッスムニダ',
      ['韓国語チャットでは「ㅅㄱ」と略すことが多い。', '일본어 채팅에서는 「おつ」라고 줄여 써요.', 'Chat shortcuts: ㅅㄱ (Korean), おつ (Japanese).']),
    P('b-thanks', 'basic', 'Thank you', 'ありがとう', null, '고마워요', 'コマウォヨ'),
    P('b-sorry', 'basic', 'Sorry', 'ごめん', null, '미안해요', 'ミアネヨ',
      ['より丁寧に謝るなら「죄송해요（チェソンヘヨ）」。', '더 가볍게는 「ごめん」, 정중하게는 「すみません」.', 'Politer Korean: 죄송해요. Politer Japanese: すみません.']),
    P('b-np', 'basic', 'No worries / Don\'t mind', 'どんまい', null, '괜찮아요', 'ケンチャナヨ',
      ['味方がミスしたときの励まし。', '팀원이 실수했을 때 위로하는 말 (Don\'t mind).', 'Said to a teammate after a mistake.']),
    P('b-nice', 'basic', 'Nice!', 'ナイス！', null, '나이스!', 'ナイス!'),
    P('b-wp', 'basic', 'Well played', 'うまい！', null, '잘했어요!', 'チャレッソヨ!'),
    P('b-ok', 'basic', 'Got it / Roger', '了解', 'りょうかい', '알겠어요', 'アルゲッソヨ',
      ['短く「り」「りょ」とも。', '짧게 「り」「りょ」라고도 해요.', 'Japanese players shorten it to り / りょ.']),
    P('b-letsgo', 'basic', 'Let\'s go!', '行こう！', 'いこう！', '가자!', 'カジャ!'),
    P('b-canjp', 'basic', 'Can you speak Japanese?', '日本語話せますか？', 'にほんごはなせますか？', '일본어 할 줄 아세요?', 'イルボノ ハル チュル アセヨ?'),
    P('b-littleko', 'basic', 'I speak a little Korean', '韓国語が少し話せます', 'かんこくごがすこしはなせます', '한국어 조금 할 수 있어요', 'ハングゴ チョグム ハル ス イッソヨ'),
    P('b-hearme', 'basic', 'Can you hear me?', '聞こえてますか？', 'きこえてますか？', '제 목소리 들려요?', 'チェ モクソリ トゥルリョヨ?'),
    P('b-again', 'basic', 'One more game?', 'もう1回やる？', 'もういっかいやる？', '한 판 더 할래요?', 'ハン パン ト ハルレヨ?'),

    /* ---------- callout ---------- */
    P('c-one', 'callout', 'One enemy here', '1人いる', 'ひとりいる', '한 명 있어', 'ハン ミョン イッソ'),
    P('c-twoa', 'callout', 'Two on A', 'Aに2人', 'Aにふたり', 'A에 두 명', 'エイエ トゥ ミョン'),
    P('c-allA', 'callout', 'They\'re all A', '全員A', 'ぜんいんA', '다 A야', 'タ エイヤ'),
    P('c-pushb', 'callout', 'They\'re pushing B', 'Bに詰めてきてる', 'Bにつめてきてる', 'B로 밀고 와', 'ビロ ミルゴ ワ',
      ['「詰める」＝前に出て距離を縮めること。', '「詰める(つめる)」= 앞으로 밀고 들어오다.', '詰める = to push forward / close the distance.']),
    P('c-low', 'callout', 'He\'s one-shot (very low HP)', 'そいつミリ！', 'そいつミリ！', '그 적 딸피야!', 'ク チョク ッタルピヤ!',
      ['「딸피」＝HPがわずか。日本語の「ミリ」と同じ感覚。', '「ミリ」= 체력이 거의 없는 상태. 한국어 「딸피」와 같아요.', '딸피 (KR) and ミリ (JP) both mean "almost no HP left".']),
    P('c-dmg', 'callout', 'I hit him for 100', '100削った', 'ひゃくけずった', '백 딜 넣었어', 'ペク ディル ノオッソ',
      ['「딜」＝ダメージ。', '「削った(けずった)」= 체력을 깎았다(딜 넣었다).', '딜 = damage (KR). 削る = to chip HP (JP).']),
    P('c-last', 'callout', 'Last one', 'ラスト1人', 'ラストひとり', '한 명 남았어', 'ハン ミョン ナマッソ'),
    P('c-killed', 'callout', 'I got one', '1人やった', 'ひとりやった', '한 명 잡았어', 'ハン ミョン チャバッソ'),
    P('c-dead', 'callout', 'I\'m dead, sorry', '死んだ、ごめん', 'しんだ、ごめん', '죽었어, 미안', 'チュゴッソ、ミアン'),
    P('c-rotate', 'callout', 'They\'re rotating', 'ローテしてる', null, '로테 돌고 있어', 'ロテ トルゴ イッソ',
      ['「로테（ローテ）」＝ローテーション、サイト間の移動。', '「ローテ」= 로테이션(사이트 이동).', 'Rotate = move to the other site.']),
    P('c-back', 'callout', 'Watch your back!', '裏注意！', 'うらちゅうい！', '뒤 조심!', 'トゥィ チョシム!'),
    P('c-flank', 'callout', 'One flanking behind us', '裏に1人いる', 'うらにひとりいる', '뒤에 한 명 있어', 'トゥィエ ハン ミョン イッソ',
      ['「裏取り」＝背後に回り込むこと。', '「裏取り(うらどり)」= 뒤를 잡으러 돌아오는 것.', '裏取り = flanking.']),
    P('c-op', 'callout', 'Operator mid', 'ミッドにオペ', null, '미드에 오퍼', 'ミドゥエ オポ',
      ['オペレーターは韓国では「오퍼」「옵」と略す。', '오퍼레이터는 일본에서 「オペ」라고 줄여요.', 'Operator: 오퍼/옵 (KR), オペ (JP).']),
    P('c-steps', 'callout', 'I heard footsteps', '足音聞こえた', 'あしおときこえた', '발소리 들렸어', 'パルソリ トゥルリョッソ'),
    P('c-heaven', 'callout', 'Enemy in Heaven', 'ヘブンにいる', null, '헤븐에 있어', 'ヘブネ イッソ'),
    P('c-hold', 'callout', 'He\'s holding an angle', '置いてる', 'おいてる', '각 보고 있어', 'カク ポゴ イッソ',
      ['「각 보다」＝角度を見張る。日本語の「置き」。', '「置いてる」= 각 잡고 기다리는 중.', 'Holding an angle: 置き (JP) / 각 보다 (KR).']),
    P('c-unknown', 'callout', 'I don\'t know where he is', '位置わからない', 'いちわからない', '위치 몰라', 'ウィチ モルラ'),

    /* ---------- tactics ---------- */
    P('t-rushb', 'tactics', 'Let\'s rush B', 'Bラッシュしよう', null, 'B 러시 가자', 'ビ ロシ カジャ'),
    P('t-rota', 'tactics', 'Rotate to A', 'A寄って', 'Aよって', 'A로 돌아', 'エイロ トラ',
      ['「寄る」＝そのサイトに移動・カバーしに行く。', '「寄る(よる)」= 그쪽으로 이동해서 지원하다.', '寄る = move over to support that site.']),
    P('t-fallback', 'tactics', 'Fall back', '引いて', 'ひいて', '빠져', 'ッパジョ'),
    P('t-wait', 'tactics', 'Wait', '待って', 'まって', '기다려', 'キダリョ'),
    P('t-together', 'tactics', 'Let\'s go in together', '一緒に入ろう', 'いっしょにはいろう', '같이 들어가자', 'カチ トゥロガジャ'),
    P('t-entry', 'tactics', 'I\'ll entry first', '先に入る', 'さきにはいる', '내가 먼저 들어갈게', 'ネガ モンジョ トゥロガルケ'),
    P('t-trade', 'tactics', 'Trade me', 'トレードお願い', 'トレードおねがい', '트레이드 부탁해', 'トゥレイドゥ プタケ'),
    P('t-cover', 'tactics', 'Cover me', 'カバーして', null, '커버해 줘', 'コボヘ ジュォ'),
    P('t-walk', 'tactics', 'Walk in quietly', '歩きで行こう', 'あるきでいこう', '걸어서 가자', 'コロソ カジャ'),
    P('t-stack', 'tactics', 'Three of us hold A', 'Aに3人いよう', 'Aにさんにんいよう', 'A에 세 명 서자', 'エイエ セ ミョン ソジャ'),
    P('t-fake', 'tactics', 'Let\'s fake', 'フェイク入れよう', 'フェイクいれよう', '페이크 주자', 'ペイク チュジャ'),
    P('t-slow', 'tactics', 'Let\'s play slow', 'ゆっくり行こう', 'ゆっくりいこう', '천천히 하자', 'チョンチョニ ハジャ'),
    P('t-time', 'tactics', 'No time left!', '時間ない！', 'じかんない！', '시간 없어!', 'シガン オプソ!'),
    P('t-retake', 'tactics', 'Let\'s retake', 'リテイクしよう', null, '리테이크 하자', 'リテイク ハジャ'),
    P('t-nopeek', 'tactics', 'Don\'t peek', 'ピークしないで', null, '피킹하지 마', 'ピキンハジ マ'),
    P('t-follow', 'tactics', 'Follow me', 'ついてきて', null, '따라와', 'ッタラワ'),
    P('t-mid', 'tactics', 'Go mid', 'ミッド行って', 'ミッドいって', '미드 가 줘', 'ミドゥ カ ジュォ'),

    /* ---------- spike ---------- */
    P('s-plantit', 'spike', 'Plant the spike', '設置して', 'せっちして', '설치해', 'ソルチヘ'),
    P('s-planting', 'spike', 'I\'m planting', '設置する！', 'せっちする！', '설치할게!', 'ソルチハルケ!'),
    P('s-planted', 'spike', 'Spike is down on A', 'A設置', 'Aせっち', 'A 설치됐어', 'エイ ソルチドェッソ'),
    P('s-sound', 'spike', 'They\'re planting (I hear it)', '設置音！', 'せっちおん！', '설치 소리 나!', 'ソルチ ソリ ナ!'),
    P('s-defuse', 'spike', 'Defuse it', '解除して', 'かいじょして', '해체해', 'ヘチェヘ'),
    P('s-defcover', 'spike', 'I\'m defusing, cover me', '解除するからカバーして', 'かいじょするからカバーして', '해체할게, 커버해 줘', 'ヘチェハルケ、コボヘ ジュォ'),
    P('s-half', 'spike', 'Half defuse', 'ハーフ解除', 'ハーフかいじょ', '반 해체', 'パン ヘチェ',
      ['4秒地点まで解除すると途中から再開できる。', '해체를 절반까지 해 두면 그 지점부터 다시 할 수 있어요.', 'Defusing halfway saves progress at the midpoint.']),
    P('s-tap', 'spike', 'Fake defuse (tap)', '刺しフェイク', 'さしフェイク', '해체 페이크', 'ヘチェ ペイク',
      ['「刺す」＝解除を始めること。', '「刺す(さす)」= 해체를 시작하다.', '刺す = start defusing (JP slang).']),
    P('s-dropped', 'spike', 'The spike is dropped', 'スパイク落ちてる', 'スパイクおちてる', '스파이크 떨어져 있어', 'スパイク ットロジョ イッソ'),
    P('s-give', 'spike', 'Give me the spike', 'スパイクちょうだい', null, '스파이크 줘', 'スパイク チュォ'),
    P('s-late', 'spike', 'Can\'t make the defuse in time', '解除間に合わない', 'かいじょまにあわない', '시간 안 돼, 해체 못 해', 'シガン アン ドェ、ヘチェ モッテ'),

    /* ---------- economy ---------- */
    P('e-eco', 'economy', 'Eco round', 'エコ', null, '에코', 'エコ'),
    P('e-full', 'economy', 'Full buy', 'フルバイ', null, '풀바이', 'プルバイ'),
    P('e-force', 'economy', 'Force buy', 'フォースバイ', null, '포스바이', 'ポスバイ'),
    P('e-save', 'economy', 'Save', 'セーブ', null, '세이브', 'セイブ'),
    P('e-buyme', 'economy', 'Can you buy me a Vandal?', 'ヴァンダル買ってくれない？', 'ヴァンダルかってくれない？', '밴달 하나 사 줄 수 있어?', 'ペンダル ハナ サ ジュル ス イッソ?'),
    P('e-drop', 'economy', 'Drop me a gun', '武器落として', 'ぶきおとして', '총 좀 드랍해 줘', 'チョン チョム トゥラペ ジュォ'),
    P('e-nomoney', 'economy', 'I have no money', 'お金ない', 'おかねない', '돈 없어', 'トン オプソ'),
    P('e-what', 'economy', 'What should we buy?', '何買う？', 'なにかう？', '뭐 살까?', 'ムォ サルッカ?'),
    P('e-armor', 'economy', 'Make sure to buy armor', 'アーマー絶対買って', 'アーマーぜったいかって', '방어구 꼭 사', 'パンオグ ッコク サ'),

    /* ---------- ability ---------- */
    P('a-ultready', 'ability', 'My ult is ready', 'ウルト溜まった', 'ウルトたまった', '궁 찼어', 'クン チャッソ',
      ['「궁」＝궁극기（究極技＝ウルト）の略。', '「ウルト」= 궁극기(궁).', '궁 (KR) / ウルト (JP) = ultimate.']),
    P('a-useult', 'ability', 'Use your ult', 'ウルト使って', 'ウルトつかって', '궁 써 줘', 'クン ッソ ジュォ'),
    P('a-enemyult', 'ability', 'Enemy has ult', '敵ウルトある', 'てきウルトある', '적 궁 있어', 'チョク クン イッソ'),
    P('a-smoke', 'ability', 'I\'ll smoke', 'モク焚く', 'モクたく', '연막 깔게', 'ヨンマク ッカルケ',
      ['日本語の「モク」＝スモーク。韓国語は「연막」「스모크」。', '「モク」= 스모크(연막).', 'モク (JP) and 연막 (KR) = smoke.']),
    P('a-flash', 'ability', 'Flashing in', 'フラッシュ入れる', 'フラッシュいれる', '섬광 던질게', 'ソムグァン トンジルケ'),
    P('a-dontlook', 'ability', 'Don\'t look (flash)', 'フラッシュ見ないで', 'フラッシュみないで', '섬광 보지 마', 'ソムグァン ポジ マ'),
    P('a-flashed', 'ability', 'I got flashed', 'フラッシュ食らった', 'フラッシュくらった', '섬광 맞았어', 'ソムグァン マジャッソ'),
    P('a-molly', 'ability', 'I\'ll throw a molly', 'モロ入れる', 'モロいれる', '몰리 넣을게', 'モルリ ノウルケ',
      ['「モロ／몰리」＝モロトフ、火炎系スキル。', '「モロ」= 몰로토프(화염 스킬).', 'Molly = molotov-type ability.']),
    P('a-heal', 'ability', 'Heal me please', '回復ください', 'かいふくください', '힐 좀 줘', 'ヒル チョム チュォ'),
    P('a-rez', 'ability', 'Revive me', '蘇生して', 'そせいして', '부활시켜 줘', 'プファルシキョ ジュォ'),
    P('a-drone', 'ability', 'Sending drone', 'ドローン出す', 'ドローンだす', '드론 보낼게', 'トゥロン ポネルケ'),
    P('a-recon', 'ability', 'I\'ll scan for info', '索敵する', 'さくてきする', '정찰할게', 'チョンチャラルケ'),
    P('a-wall', 'ability', 'I\'ll put up a wall', '壁出す', 'かべだす', '벽 칠게', 'ピョク チルケ'),
    P('a-none', 'ability', 'I\'m out of abilities', 'スキルもうない', null, '스킬 없어', 'スキル オプソ'),

    /* ---------- place ---------- */
    P('l-site', 'place', 'A site', 'Aサイト', null, 'A 사이트', 'エイ サイトゥ'),
    P('l-mid', 'place', 'Mid', 'ミッド', null, '미드', 'ミドゥ'),
    P('l-heaven', 'place', 'Heaven', 'ヘブン', null, '헤븐', 'ヘブン'),
    P('l-hell', 'place', 'Hell', 'ヘル', null, '헬', 'ヘル'),
    P('l-long', 'place', 'Long', 'ロング', null, '롱', 'ロン'),
    P('l-short', 'place', 'Short', 'ショート', null, '숏', 'ショッ'),
    P('l-main', 'place', 'Main', 'メイン', null, '메인', 'メイン'),
    P('l-spawn', 'place', 'Spawn', 'スポーン', null, '스폰', 'スポン'),
    P('l-default', 'place', 'Default (plant spot)', 'デフォルト', null, '디폴트', 'ディポルトゥ'),
    P('l-corner', 'place', 'Corner', '角', 'かど', '코너', 'コノ'),
    P('l-box', 'place', 'Box', '箱', 'はこ', '박스', 'パクス'),
    P('l-behind', 'place', 'Behind', '裏', 'うら', '뒤', 'トゥィ'),
    P('l-left', 'place', 'Left', '左', 'ひだり', '왼쪽', 'ウェンッチョク'),
    P('l-right', 'place', 'Right', '右', 'みぎ', '오른쪽', 'オルンッチョク'),
    P('l-attack', 'place', 'Attack side', '攻め', 'せめ', '공격', 'コンギョク'),
    P('l-defense', 'place', 'Defense side', '守り', 'まもり', '수비', 'スビ'),

    /* ---------- reaction ---------- */
    P('r-clutch', 'reaction', 'Clutch!', 'クラッチ！', null, '클러치!', 'クルロチ!'),
    P('r-ace', 'reaction', 'Ace!', 'エース！', null, '에이스!', 'エイス!'),
    P('r-niceshot', 'reaction', 'Nice shot!', 'ナイスショット！', null, '나이스 샷!', 'ナイス シャッ!'),
    P('r-insane', 'reaction', 'That\'s insane!', 'えぐい！', null, '미쳤다!', 'ミチョッタ!',
      ['どちらも「すごすぎる」という褒め言葉のスラング。', '둘 다 "대박, 엄청나다"라는 칭찬 슬랭이에요.', 'Both are slang praise: "that\'s crazy good".']),
    P('r-stillwin', 'reaction', 'We can still win!', 'まだいける！', null, '아직 할 수 있어!', 'アジク ハル ス イッソ!'),
    P('r-next', 'reaction', 'Let\'s take the next round', '切り替えていこう', 'きりかえていこう', '다음 라운드 잡자', 'タウム ラウンドゥ チャプチャ'),
    P('r-close', 'reaction', 'So close!', '惜しい！', 'おしい！', '아깝다!', 'アッカプタ!'),
    P('r-danger', 'reaction', 'That was dangerous', '危なかった', 'あぶなかった', '위험했다', 'ウィホメッタ'),
    P('r-calm', 'reaction', 'Stay calm', '落ち着いていこう', 'おちついていこう', '침착하게 하자', 'チムチャカゲ ハジャ'),
    P('r-mybad', 'reaction', 'My bad, sorry', '今のミス、ごめん', 'いまのミス、ごめん', '내 실수야, 미안', 'ネ シルスヤ、ミアン'),
    P('r-gg', 'reaction', 'GG', 'GG', 'ジージー', '지지', 'チジ'),

    /* ---------- chat ---------- */
    P('ch-ok', 'chat', 'OK', 'おけ', null, 'ㅇㅋ', 'オケイ',
      ['「오케이」の子音だけを取った略語。', '「オッケー」를 줄인 말.', 'Consonants of 오케이 (okay).'], { koSay: '오케이' }),
    P('ch-yes', 'chat', 'Yeah', 'うん', null, 'ㅇㅇ', 'ウンウン', ['「응응」の略。', '가벼운 대답.', 'Short for 응응.'], { koSay: '응응' }),
    P('ch-no', 'chat', 'No / Nope', 'いや、なしで', null, 'ㄴㄴ', 'ノノ', ['「노노」の略。', '「なしで」= 그건 안 돼/하지 말자.', 'Short for 노노 (no no).'], { koSay: '노노' }),
    P('ch-go', 'chat', 'Go go', 'いこ', null, 'ㄱㄱ', 'コゴ', ['「고고」の略。', '「行こう」의 캐주얼한 줄임.', 'Short for 고고 (go go).'], { koSay: '고고' }),
    P('ch-sorry', 'chat', 'Sorry (chat)', 'すまん', null, 'ㅈㅅ', 'チェソン', ['「죄송」の略。', '「すまん」= 가볍게 미안.', 'Short for 죄송 (sorry).'], { koSay: '죄송' }),
    P('ch-thx', 'chat', 'Thx', 'あざ', null, 'ㄳ', 'カムサ', ['「감사」の略。日本語の「あざ」は「ありがとうございます」の略。', '「あざ」는 「ありがとうございます」의 줄임말.', 'ㄳ = 감사, あざ = ありがとうございます.'], { koSay: '감사' }),
    P('ch-gj', 'chat', 'Good work / GG', 'おつ', null, 'ㅅㄱ', 'スゴ', ['「수고」の略。', '「おつ」는 「お疲れ様」의 줄임.', 'ㅅㄱ = 수고, おつ = お疲れ様.'], { koSay: '수고' }),
    P('ch-hi', 'chat', 'Hi', 'ちわ', null, 'ㅎㅇ', 'ハイ', ['「하이」の略。', '「ちわ」는 「こんにちは」의 줄임.', 'ㅎㅇ = 하이, ちわ = こんにちは.'], { koSay: '하이' }),
    P('ch-lol', 'chat', 'lol', '草', 'くさ', 'ㅋㅋㅋ', 'ククク',
      ['日本語の「草」「www」と同じ笑い。', '「草(くさ)」, 「www」= ㅋㅋㅋ.', '草 / www (JP) = ㅋㅋㅋ (KR) = lol.'], { koSay: '크크크' }),
    P('ch-wow', 'chat', 'Whoa / Scary', 'やば', null, 'ㄷㄷ', 'トルトル', ['「덜덜（ブルブル）」の略。驚き・怖さ。', '「やば」= 놀람, 대박.', 'Short for 덜덜 (trembling): shock or awe.'], { koSay: '덜덜' }),
    P('ch-cry', 'chat', 'T_T', 'つら', null, 'ㅠㅠ', 'ユユ', ['泣き顔の顔文字。', '「つら」= 「つらい」(괴롭다)의 줄임.', 'Crying face.'], { koSay: '유유' }),
    P('ch-real', 'chat', 'For real', 'ガチ', null, 'ㄹㅇ', 'レアル', ['「리얼」の略。', '「ガチ」= 진짜, 진심.', 'ㄹㅇ = 리얼 (real), ガチ = seriously.'], { koSay: '리얼' }),

    /* ---------- agent ---------- */
    T('agent', 'Brimstone', 'ブリムストーン', null, '브림스톤', 'ブリムストン'),
    T('agent', 'Viper', 'ヴァイパー', null, '바이퍼', 'パイポ'),
    T('agent', 'Omen', 'オーメン', null, '오멘', 'オメン'),
    T('agent', 'Killjoy', 'キルジョイ', null, '킬조이', 'キルジョイ'),
    T('agent', 'Cypher', 'サイファー', null, '사이퍼', 'サイポ'),
    T('agent', 'Sova', 'ソーヴァ', null, '소바', 'ソバ'),
    T('agent', 'Sage', 'セージ', null, '세이지', 'セイジ'),
    T('agent', 'Phoenix', 'フェニックス', null, '피닉스', 'ピニクス'),
    T('agent', 'Jett', 'ジェット', null, '제트', 'チェトゥ'),
    T('agent', 'Reyna', 'レイナ', null, '레이나', 'レイナ'),
    T('agent', 'Raze', 'レイズ', null, '레이즈', 'レイジュ'),
    T('agent', 'Breach', 'ブリーチ', null, '브리치', 'プリチ'),
    T('agent', 'Skye', 'スカイ', null, '스카이', 'スカイ'),
    T('agent', 'Yoru', 'ヨル', null, '요루', 'ヨル'),
    T('agent', 'Astra', 'アストラ', null, '아스트라', 'アストゥラ'),
    T('agent', 'KAY/O', 'KAY/O', 'ケイオー', '케이/오', 'ケイオ'),
    T('agent', 'Chamber', 'チェンバー', null, '체임버', 'チェイムボ'),
    T('agent', 'Neon', 'ネオン', null, '네온', 'ネオン'),
    T('agent', 'Fade', 'フェイド', null, '페이드', 'ペイドゥ'),
    T('agent', 'Harbor', 'ハーバー', null, '하버', 'ハボ'),
    T('agent', 'Gekko', 'ゲッコー', null, '게코', 'ケコ'),
    T('agent', 'Deadlock', 'デッドロック', null, '데드록', 'テドゥロク'),
    T('agent', 'Iso', 'アイソ', null, '아이소', 'アイソ'),
    T('agent', 'Clove', 'クローヴ', null, '클로브', 'クルロブ'),
    T('agent', 'Vyse', 'ヴァイス', null, '바이스', 'パイス'),
    T('agent', 'Tejo', 'テホ', null, '테호', 'テホ'),
    T('agent', 'Waylay', 'ウェイレイ', null, '웨이레이', 'ウェイレイ'),

    /* ---------- weapon ---------- */
    T('weapon', 'Classic', 'クラシック', null, '클래식', 'クルレシク'),
    T('weapon', 'Shorty', 'ショーティー', null, '쇼티', 'ショティ'),
    T('weapon', 'Frenzy', 'フレンジー', null, '프렌지', 'プレンジ'),
    T('weapon', 'Ghost', 'ゴースト', null, '고스트', 'コストゥ'),
    T('weapon', 'Sheriff', 'シェリフ', null, '셰리프', 'シェリプ'),
    T('weapon', 'Stinger', 'スティンガー', null, '스팅어', 'スティンオ'),
    T('weapon', 'Spectre', 'スペクター', null, '스펙터', 'スペクト'),
    T('weapon', 'Bucky', 'バッキー', null, '버키', 'ポキ'),
    T('weapon', 'Judge', 'ジャッジ', null, '저지', 'チョジ'),
    T('weapon', 'Bulldog', 'ブルドッグ', null, '불독', 'プルドク'),
    T('weapon', 'Guardian', 'ガーディアン', null, '가디언', 'カディオン'),
    T('weapon', 'Phantom', 'ファントム', null, '팬텀', 'ペントム'),
    T('weapon', 'Vandal', 'ヴァンダル', null, '밴달', 'ペンダル'),
    T('weapon', 'Marshal', 'マーシャル', null, '마샬', 'マシャル'),
    T('weapon', 'Outlaw', 'アウトロー', null, '아웃로', 'アウッロ'),
    T('weapon', 'Operator', 'オペレーター', null, '오퍼레이터', 'オポレイト'),
    T('weapon', 'Ares', 'アレス', null, '아레스', 'アレス'),
    T('weapon', 'Odin', 'オーディン', null, '오딘', 'オディン'),
    T('weapon', 'Knife', 'ナイフ', null, '칼', 'カル'),

    /* ---------- map ---------- */
    T('map', 'Ascent', 'アセント', null, '어센트', 'オセントゥ'),
    T('map', 'Bind', 'バインド', null, '바인드', 'パインドゥ'),
    T('map', 'Haven', 'ヘイヴン', null, '헤이븐', 'ヘイブン'),
    T('map', 'Split', 'スプリット', null, '스플릿', 'スプルリッ'),
    T('map', 'Icebox', 'アイスボックス', null, '아이스박스', 'アイスバクス'),
    T('map', 'Breeze', 'ブリーズ', null, '브리즈', 'プリジュ'),
    T('map', 'Fracture', 'フラクチャー', null, '프랙처', 'プレクチョ'),
    T('map', 'Pearl', 'パール', null, '펄', 'ポル'),
    T('map', 'Lotus', 'ロータス', null, '로터스', 'ロトス'),
    T('map', 'Sunset', 'サンセット', null, '선셋', 'ソンセッ'),
    T('map', 'Abyss', 'アビス', null, '어비스', 'オビス')
  ];

  window.CL_DATA = { cats, items };
})();

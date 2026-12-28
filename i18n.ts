import {roles,readings} from './deck.ts'

export type Language='en'|'vi'

const vi={
  'History':'Lịch sử','Event history':'Lịch sử thông báo',
  'No events yet.':'Chưa có thông báo nào trong ván này.','Only you':'Chỉ mình bạn',
  'Day report':'Kết quả cuối ngày','Day {name}':'Ngày {name}',
  'Detained':'Bị giam','{name} is detained tonight.':'{name} bị giam đêm nay.',
  'Hanged':'Bị treo cổ','The village voted to hang {name}.':'Dân làng đã bỏ phiếu treo cổ {name}.',
  'Night report':'Chuyện đêm qua','Next':'Tiếp theo',
  'Survived the bite':'Thoát chết','{name} survived a wolf bite.':'{name} bị sói cắn nhưng đã thoát chết.',
  'Survived poisoning':'Sống sót sau khi bị đầu độc','{name} survived the poison.':'{name} bị đầu độc nhưng đã thoát chết.',
  'Escaped the Serial Killer':'Thoát khỏi Kẻ giết người','{name} survived the Serial Killer’s attack.':'{name} bị Kẻ giết người tấn công nhưng đã sống sót.',
  'One potion saves one player. Priority is wolf bite, then knife attack, then poison.':'Một bình cứu được một người. Ưu tiên người bị sói cắn, rồi đến người bị Kẻ giết người tấn công, cuối cùng là người bị đầu độc.',
  'Fatal bite':'Sói cắn','{name} was killed by the wolves.':'{name} đã chết vì bị sói cắn.',
  'Poison':'Trúng độc','{name} died from the Witch’s poison.':'{name} đã chết vì thuốc độc của Phù thủy.',
  'Knife attack':'Bị sát hại','{name} was killed by the Serial Killer.':'{name} đã bị Kẻ giết người sát hại.',
  'Execution':'Xử tử','{name} was executed in detention.':'{name} đã bị xử tử trong lúc bị giam.',
  'Heartbreak':'Chết theo người yêu','Hunter’s shot':'Phát súng của Thợ săn',
  '{name} was shot by a Hunter.':'{name} đã bị Thợ săn bắn chết.',
  'Revival':'Hồi sinh','Silenced':'Bị cấm nói','{name} cannot speak or send messages today.':'Hôm nay, {name} không thể nói hoặc nhắn tin.',
  'Quiet night':'Đêm yên bình',
  'Survived':'Thoát chết','{name} survived {causes}.':'{name} đã sống sót sau khi {causes}.',
  'being bitten by wolves':'bị sói cắn','being attacked by the Serial Killer':'bị Kẻ giết người tấn công',
  'being poisoned by the Witch':'bị Phù thủy đầu độc',
  'Prediction result':'Kết quả tiên đoán',
  'Causes of death':'Thông báo tử vong',
  '{name} died from {causes}.':'{name} đã chết vì {causes}.',
  'a wolf bite':'vết cắn của sói','the Serial Killer’s knife':'nhát dao của Kẻ giết người',
  'the Witch’s poison':'thuốc độc của Phù thủy','execution in detention':'bị xử tử trong lúc bị giam',
  'a Hunter’s shot':'phát súng của Thợ săn','heartbreak':'đau buồn vì mất người yêu','hanging':'bị treo cổ',
  'Reveal':'Lật bài','Your role':'Vai trò của bạn','Ready':'Sẵn sàng',
  'Waiting for players':'Chờ người chơi khác','Back to game':'Trở lại ván',
  'Ready players':'Đã sẵn sàng',
  'Profile saved for this visit only.':'Chỉ lưu nhân vật cho lần chơi này.',
  'Play with bots':'Chơi với bot',
  'Character':'Nhân vật','Player name':'Tên người chơi','Outfit color':'Màu áo','Avatar':'Diện mạo',
  'Name already in use':'Tên này đã có người dùng','Use 1–16 letters, digits, spaces, - or _.':'Dùng 1–16 chữ cái, chữ số, dấu cách, - hoặc _.',
  'Fox':'Cáo','Rabbit':'Thỏ','Panda':'Gấu trúc','Tiger':'Hổ','Owl':'Cú mèo','Deer':'Hươu',
  'Cat':'Mèo','Koala':'Gấu túi','Frog':'Ếch','Penguin':'Chim cánh cụt','Pig':'Heo',
  'Dog':'Chó','Mouse':'Chuột','Duck':'Vịt','Chicken':'Gà','Elephant':'Voi',
  'Click a card to add it':'Nhấn vào thẻ để thêm','Click a card to remove it':'Nhấn vào thẻ để bỏ',
  'Add {name}':'Thêm {name}','Remove {name}':'Bỏ {name}',
  'Deck':'Bộ bài','Choose cards':'Chọn bài','All cards':'Tất cả thẻ',
  'Clear deck':'Xóa hết thẻ','In deck':'Đã chọn','Wolf team':'Phe sói','Village team':'Phe dân',
  'Cupid':'Thần tình yêu','Medium':'Thầy đồng',
  'On the first night, pair two players, including yourself if you wish.':'Đêm đầu, chọn hai người để ghép đôi, có thể chọn cả mình.',
  'Talk to ghosts during the shared night turn. Once per game, revive a ghost at dawn. You cannot revive yourself.':'Trò chuyện với hồn ma trong lượt đêm chung. Một lần mỗi ván, hồi sinh một hồn ma lúc trời sáng. Không thể tự hồi sinh.',
  'During discussion, nomination or voting, choose tonight’s prisoner. You cannot detain yourself. Two uses per game, never the same person on consecutive nights. Question them privately during the shared turn. They cannot act and only you can kill them.':'Khi thảo luận, đề cử hoặc bình chọn, chọn người để giam đêm tới. Không thể tự giam mình. Giam tối đa hai lần mỗi ván, không giam cùng người hai đêm liên tiếp. Tra khảo riêng trong lượt đêm chung. Người bị giam mất kỹ năng và chỉ bạn có thể giết họ.',
  'Priest':'Mục sư','Holy water':'Nước thánh',
  'Once per game during discussion, nomination or voting, throw holy water at a player. You cannot target yourself. A wolf dies. Otherwise you die of shame.':'Một lần mỗi ván, khi thảo luận, đề cử hoặc bình chọn, ném nước thánh vào một người. Không thể dùng lên bản thân. Nếu trúng sói, sói chết. Nếu ném nhầm, bạn chết vì quá hổ thẹn.',
  'Throw holy water at {name}?':'Ném nước thánh vào {name}?',
  'If they are not a wolf, you die.':'Nếu người này không phải sói, bạn sẽ chết.',
  '{name} was a wolf and died from holy water.':'{name} là sói và đã chết vì nước thánh.',
  '{name} threw holy water at the wrong person and died of shame.':'Mục sư {name} ném nhầm nước thánh và chết vì quá hổ thẹn.',
  'Officer':'Cảnh sát','Detention':'Giam giữ','Interrogation':'Tra khảo',
  'Detain {name} tonight?':'Giam {name} đêm nay?','Tonight’s prisoner · {name}':'Sẽ giam đêm nay · {name}','Execute {name}':'Xử tử {name}','Revive {name}':'Hồi sinh {name}',
  'Detentions left · {name}':'Lượt giam còn lại · {name}',
  'Detained · Your abilities are blocked.':'Bạn bị giam và không thể dùng kỹ năng đêm nay.',
  '{name} returned to life.':'{name} đã hồi sinh.',
  'Only one Cupid can pair the lovers.':'Chỉ được chọn một Thần tình yêu.',
  'Kill {name}':'Giết {name}','Serial Killer wins':'Kẻ giết người thắng','Draw':'Hòa',
  'You were shot by another Hunter.':'Bạn đã bị Thợ săn khác bắn chết.',
  'Your final shot':'Phát súng cuối của bạn',
  'Choose a living player to shoot or skip your turn.':'Chọn một người còn sống để bắn hoặc bỏ qua lượt.',
  'Wait for your turn to take your final shot.':'Hãy chờ đến lượt bạn bắn phát súng cuối.',
  'Hunter shot':'Phát súng cuối','Missionary wins':'Kẻ truyền giáo thắng',
  'Shoot {name}':'Bắn {name}','Silence {name}':'Cấm nói {name}','Recruit {name}':'Kết nạp {name}',
  'Silenced today':'Hôm nay bạn không thể nói hoặc nhắn tin.',
  'Recruited':'Đã kết nạp','You have joined a cult.':'Bạn đã gia nhập giáo phái.',
  '{name} was shot.':'{name} đã bị bắn.',
  'Hunter':'Thợ săn',
  'If you die at night or are hanged by day, you may shoot a survivor before the results are announced. No shot if you die in detention.':'Nếu chết ban đêm hoặc bị treo cổ ban ngày, bạn được bắn một người còn sống trước khi công bố kết quả. Không được bắn nếu chết trong lúc bị giam.',
  'Enchanter':'Kẻ phù phép',
  'Silence yourself or another player for the next day, blocking voice and text chat.':'Mỗi đêm chọn chính mình hoặc người khác để cấm nói và nhắn tin suốt ngày hôm sau.',
  'Missionary':'Kẻ truyền giáo',
  'Recruit yourself or another player each night. Win alone if you survive and all other survivors have joined. Members keep their roles and win conditions.':'Mỗi đêm có thể kết nạp chính mình hoặc người khác. Bạn thắng một mình nếu còn sống và mọi người sống khác đều đã gia nhập. Thành viên giữ nguyên vai trò và điều kiện thắng.',
  'Alpha Wolf':'Sói Alpha',
  'Vote to bite any living player, including yourself or another wolf. Your vote counts twice. Daytime votes count once.':'Bạn có thể chọn bất kỳ người còn sống nào, kể cả mình hoặc sói khác làm con mồi. Phiếu của bạn tính gấp đôi. Ban ngày, bạn vẫn có một phiếu.',
  'Serial Killer':'Kẻ giết người',
  'Kill one player each night. You cannot target yourself. Wolf bites cannot kill you. Win alone as the last survivor.':'Mỗi đêm giết một người. Không thể tự chọn mình. Bạn miễn nhiễm với sói cắn và thắng một mình khi là người sống cuối cùng.',
  'Wolf Mage':'Sói pháp sư','Guardian':'Bảo vệ','Witch':'Phù thủy','Mayor':'Trưởng làng',
  'Jester':'Chán đời','Independent':'Phe độc lập','Protect {name}':'Bảo vệ {name}',
  'Each night, vote to bite any living player, including yourself or another wolf.':'Mỗi đêm, bạn có thể bỏ phiếu cắn bất kỳ người còn sống nào, kể cả mình hoặc sói khác.',
  'Vote to bite any living player, including yourself or another wolf. The Seer sees you as Unknown.':'Bạn có thể bỏ phiếu cắn bất kỳ người còn sống nào, kể cả mình hoặc sói khác. Khi bị soi, bạn hiện là Không rõ.',
  'Find wolves through discussion and voting.':'Thảo luận và bỏ phiếu để tìm và loại sói.',
  'Inspect one other player each night. You immediately see Good, Evil or Unknown.':'Mỗi đêm, soi một người khác để biết ngay kết quả Thiện, Ác hoặc Không rõ.',
  'Nature':'Bản chất','Good':'Thiện','Evil':'Ác','Unknown':'Không rõ','{name} · {role}':'{name} · {role}',
  'Protect yourself or another player from wolf bites, poison and the Serial Killer. Choose a different player the next night.':'Bảo vệ mình hoặc người khác khỏi sói cắn, thuốc độc và đòn của Kẻ giết người. Không được bảo vệ cùng một người hai đêm liên tiếp.',
  'Your exile vote counts twice.':'Phiếu đuổi của bạn được tính gấp đôi.',
  'Choose whether to heal at the start of the shared night turn. One potion saves one player from bites, knife attacks or poison, in that order of priority. It is spent only on a rescue. Poison yourself or another player, even on the same night. One of each per game.':'Đầu đêm, chọn có dùng bình cứu hay không. Bình cứu một người khỏi sói cắn, đòn của Kẻ giết người hoặc thuốc độc, theo thứ tự ưu tiên đó. Chỉ mất bình khi cứu được người. Có thể đầu độc chính mình hoặc người khác cùng đêm. Mỗi loại có một bình.',
  'Win alone if the village votes you out on any day. Other deaths do not count.':'Thắng một mình nếu bị bỏ phiếu đuổi vào bất kỳ ngày nào. Chết vì lý do khác không tính.',
  'Jester wins':'Chán đời thắng',
  'Poison {name}':'Đầu độc {name}',
  'Poisoned · {name}':'Đã chọn đầu độc · {name}',
  'Use the healing potion tonight?':'Dùng bình cứu đêm nay?',
  'Poison used':'Đã dùng bình độc',
  'Deaths last night · {name}':'Đã chết đêm qua · {name}',
  'Nobody died last night.':'Đêm qua không có ai chết.',

  'Pairing':'Ghép đôi','Lovers':'Cặp đôi','Night {name}':'Đêm {name}','NIGHT':'ĐÊM','Medium and ghosts':'Thầy đồng và hồn ma',
  'Pair {name}':'Ghép đôi · {name}','Cupid is choosing the lovers.':'Thần tình yêu đang chọn cặp đôi.',
  'Choose the first lover.':'Chọn người thứ nhất.','Choose the second lover.':'Chọn người thứ hai.',
  'Pair chosen.':'Đã ghép đôi.','You can talk privately now.':'Hai bạn có thể trò chuyện riêng.',
  'The lovers are talking.':'Cặp đôi đang trò chuyện riêng.',
  '{name} died of heartbreak.':'{name} đã chết theo người yêu.',
  'Nominate a suspect.':'Chọn một người bạn nghi là sói.',
  'No majority. Nobody was exiled.':'Không ai bị đuổi khỏi làng.',
  'Look around the campfire':'Nhìn quanh đống lửa',
  'Mouse look':'Nhìn bằng chuột','On':'Bật','Off':'Tắt',
  'Skip':'Bỏ qua','Skipped':'Đã bỏ qua','Undo skip':'Hủy bỏ qua','Skip turn':'Bỏ qua lượt',
  'Skip is unavailable during voting. Only players with an action or speaking turn left need to skip. Ghosts count only during the shared night turn with a living Medium.':'Không thể bỏ qua lượt bình chọn. Chỉ người còn quyền hành động hoặc phát biểu trong lượt mới cần chọn Bỏ qua. Hồn ma chỉ được tính ở lượt đêm chung khi còn Thầy đồng sống.',
  'Controls':'Điều khiển','Getting started':'Bắt đầu','Game flow':'Diễn biến','Vote result':'Kết quả bình chọn',
  'Eliminate all wolves and Serial Killers.':'Loại hết sói và Kẻ giết người để thắng.',
  'Win when no Serial Killers remain and wolves equal or outnumber all other survivors.':'Thắng khi không còn Kẻ giết người và số sói bằng hoặc nhiều hơn số người còn lại.',
  'Share the code privately. Anyone with it can join. In Game settings, choose cards, add bots and set timers. Start with 5–16 players.':'Chỉ chia sẻ mã riêng tư. Ai có mã đều có thể vào. Trong Cài đặt ván, bạn có thể chọn bài, thêm bot và chỉnh thời gian. Bắt đầu khi có 5–16 người.',
  'Enter the six-character code to join or wait for a seat.':'Nhập mã phòng 6 ký tự để vào hoặc chờ có chỗ.',
  'Check the deck to see which roles are in play. Read your card and select Ready. The first night starts when everyone is ready. Select the card at the bottom left to review it.':'Mở Bộ bài để xem các vai trong ván. Đọc lá bài của bạn rồi nhấn Sẵn sàng. Đêm đầu tiên bắt đầu khi tất cả đã sẵn sàng. Nhấn lá bài ở góc dưới bên trái để xem lại.',
  'On the first night, Cupid pairs two players. Missing choices are random.':'Đêm đầu, Thần tình yêu chọn hai người. Hết giờ, trò chơi chọn ngẫu nhiên người còn thiếu.',
  'Lovers know each other’s roles, keep their teams and die together. They talk privately each night while alive.':'Cặp đôi biết vai trò của nhau, giữ nguyên phe và chết cùng nhau. Khi cả hai còn sống, họ trò chuyện riêng mỗi đêm.',
  'Wolves hunt, Seers inspect and Guardians protect at the same time. Tied hunts are decided at random.':'Sói chọn con mồi, Tiên tri soi và Bảo vệ cứu người cùng lúc. Khi sói hòa phiếu, trò chơi chọn ngẫu nhiên trong các mục tiêu dẫn đầu.',
  'Only your group sees you move. Ghosts talk to each other and to Mediums during the shared turn.':'Chỉ người cùng nhóm thấy bạn cử động. Hồn ma nói chuyện với nhau và với Thầy đồng trong lượt chung.',
  'Survivors discuss, then each may nominate any survivor, including themselves. Ghosts can listen.':'Người sống thảo luận rồi mỗi người có thể đề cử bất kỳ người còn sống nào, kể cả mình. Hồn ma có thể nghe.',
  'Each nominee gets a separate ballot. All living players, including the nominee, vote to exile or spare them. The Mayor’s exile vote counts twice.':'Mỗi người được đề cử có một lượt bình chọn riêng. Tất cả người sống, kể cả người được đề cử, đều được bỏ phiếu đuổi hoặc giữ lại. Phiếu đuổi của Trưởng làng tính gấp đôi.',
  'Only the sole leader with more exile votes than half the living player count is exiled. A tie spares everyone.':'Chỉ người có nhiều phiếu đuổi nhất và vượt quá nửa số người sống mới bị đuổi. Nếu hòa ở vị trí đầu, không ai bị đuổi.',
  'Look around':'Nhìn quanh','Move the mouse or swipe. With the cursor visible, drag with the left mouse button.':'Di chuột hoặc vuốt. Khi con trỏ hiện, giữ chuột trái và kéo.',
  'The closest eligible player to the cursor or crosshair is selected. Scroll to adjust external views.':'Người hợp lệ gần con trỏ hoặc tâm ngắm nhất được chọn. Lăn chuột để chỉnh khoảng cách ở góc nhìn thứ ba và trước mặt.',
  'A dot marks a human and a diamond marks a known wolf. Tap gesture keys faster to speed up.':'Dấu chấm chỉ người chơi thật, hình thoi chỉ sói đã lộ diện. Nhấn phím cử chỉ càng nhanh, nhân vật cử động càng nhanh.',
  'Release cursor':'Hiện con trỏ','Previous / next player':'Chuyển người chơi','Nod / shake head':'Gật / lắc đầu',
  'Confirm':'Đồng ý','Cancel':'Hủy','Exile {name}?':'Đuổi {name}?',
  'Select or point':'Chọn hoặc chỉ tay',
  'Aim at the ground at your feet to target yourself. Left-click to point during discussion. Confirm nominations and night actions in the prompt. Vote in the ballot window.':'Nhắm xuống đất ngay dưới chân để chọn mình. Nhấp chuột trái để chỉ tay khi thảo luận. Xác nhận đề cử và kỹ năng ban đêm trong cửa sổ hiện ra. Bỏ phiếu trong cửa sổ bình chọn.','Exile / spare':'Đuổi / giữ lại','Toggle or hold to speak':'Bật/tắt mic hoặc giữ để nói',
  'Settings':'Cài đặt','How to play':'Cách chơi','Room':'Phòng','Menu':'Trình đơn',
  'Wolfghost needs WebGL 2. Enable hardware acceleration or try another browser.':'Wolfghost cần WebGL 2. Hãy bật tăng tốc phần cứng hoặc thử trình duyệt khác.',
  'Join game':'Vào phòng','Host game':'Tạo phòng','Practice with bots':'Chơi thử với bot',
  'PLAYERS':'NGƯỜI CHƠI',
  'Waiting for host':'Đang chờ chủ phòng',
  'Host':'Chủ phòng','You':'Bạn',
  'Game settings':'Cài đặt ván', 
  'Phase times (seconds)':'Thời gian từng lượt (giây)','Reset times':'Đặt lại thời gian',
  'Cupid pairing':'Thần tình yêu ghép đôi','Lovers’ chat':'Cặp đôi trò chuyện',
  'Shared night turn':'Lượt đêm chung','Voting per nominee':'Bình chọn mỗi người',
  'Enter whole seconds from 1 to 3600.':'Nhập số giây nguyên từ 1 đến 3600.',
  'View your role':'Xem vai trò của bạn',
  'Bots':'Bot','Role cards':'Thẻ nhân vật','Recommend cards':'Gợi ý bộ bài','Apply':'Áp dụng',
  'Waiting for {name} more':'Cần thêm {name} người chơi',
  'Deal exactly one card per player.':'Tổng số thẻ phải bằng số người chơi.',
  'Wolves must have at least one card and fewer than half the seats.':'Cần ít nhất một Ma sói và số sói phải dưới một nửa số người chơi.',
  'Too many players for this game size.':'Số người và bot vượt quá số ghế.',
  'Recommended':'Đề xuất','Custom':'Tùy chỉnh','Real players':'Người thật',
  'The accused left the game.':'Người bị đề cử đã rời ván.', 'Invite friends to the lobby.':'Mời bạn bè vào phòng chờ.',
  'Invite player':'Mời bạn','Start game':'Bắt đầu',
  'Muted':'Đã tắt mic','Mic off':'Mic tắt','Mic on':'Mic bật',
  'Voice':'Âm thanh','Chat':'Trò chuyện',
  'Lobby':'Sảnh chơi','Discussion':'Thảo luận','Voting':'Bình chọn','Nomination':'Đề cử','Night':'Ban đêm','Daytime':'Ban ngày',
  'Village wins':'Phe dân thắng','Wolves win':'Phe sói thắng',
  'Werewolf':'Ma sói','Seer':'Tiên tri','Villager':'Dân làng','Ghost':'Hồn ma','Undealt':'Chưa chia vai',
  'Everyone':'Tất cả','Ghosts':'Hồn ma','Pack':'Bầy sói','Silent':'Im lặng','Village':'Dân làng',
  'Play again':'Chơi lại',
  'Chosen':'Đã chọn','Chosen · {name}':'Đã chọn · {name}',
  'The village is voting on you.':'Dân làng đang bình chọn về bạn.',
  'Exile':'Đuổi','Spare':'Giữ lại','Right click':'Chuột phải',
  'Aim at a player':'Nhắm vào người chơi',
  'Point':'Chỉ tay','Point at {name}':'Chỉ {name}','Lower hand':'Hạ tay',
  'Pointing at {name}':'Đang chỉ {name}','Yes':'Có','No':'Không',
  'Point / lower hand':'Chỉ tay / hạ tay',
  'Nominate {name}':'Đề cử {name}','Inspect {name}':'Soi {name}','Hunt {name}':'Cắn {name}',
  'DAY':'NGÀY','ALIVE':'CÒN SỐNG',
  '← → Select player':'← → Chọn người','↑ Nod':'↑ Gật đầu','↓ Shake head':'↓ Lắc đầu',
  'Swipe to look':'Vuốt để nhìn quanh',
  'Left click':'Chuột trái',
  'Camera distance':'Khoảng cách camera','Near':'Gần','Mid-distance':'Vừa','Far':'Xa',
  'Farther':'Xa hơn','Distant':'Rất xa','Panoramic':'Toàn cảnh',
  'Language':'Ngôn ngữ','Camera':'Góc nhìn','First person':'Góc nhìn thứ nhất','Third person':'Góc nhìn thứ ba','Front view':'Trước mặt',
  'Press C to switch views in the lobby or match.':'Nhấn C để đổi góc nhìn trong phòng chờ hoặc khi chơi.',
  'Start matches with mouse look on':'Nhìn bằng chuột khi bắt đầu ván',
  'Look sensitivity':'Độ nhạy','Invert vertical look':'Đảo chiều nhìn lên xuống',
  'Display':'Hình ảnh','Show player names':'Hiện tên người chơi',
  'Lower resolution to save power':'Giảm độ phân giải để tiết kiệm pin',
  'General':'Chung','Sound':'Âm thanh','Player volumes':'Từng người','Game audio':'Âm thanh trò chơi',
  'Master volume':'Âm lượng tổng','Background music':'Nhạc nền','Ambience':'Môi trường',
  'Game effects':'Hiệu ứng game','Interface sounds':'Tiếng giao diện',
  'Voice and microphone':'Giọng nói và mic','Voice playback':'Giọng nói chung',
  'Only when you are a ghost':'Chỉ khi bạn là hồn ma',
  'Living voices':'Người sống','Ghost voices':'Hồn ma','Microphone volume':'Âm lượng mic',
  'Living':'Người sống','Mute':'Tắt tiếng','Unmute':'Bật tiếng','Mute {name}':'Tắt tiếng {name}',
  'Individual controls appear when other players connect.':'Bạn có thể chỉnh âm lượng từng người khi có người khác vào phòng.',
  'Browser storage is unavailable. Changes last until you reload.':'Trình duyệt không thể lưu cài đặt. Thay đổi chỉ có hiệu lực đến khi tải lại trang.',
  'Reset defaults':'Đặt lại mặc định','Done':'Xong',
  'Copied':'Đã sao chép','Copy selected text manually':'Hãy sao chép phần đã chọn',
  'TURN unavailable. Check your network or configure a private relay.':'Không kết nối được TURN. Kiểm tra mạng hoặc cấu hình máy chủ chuyển tiếp riêng.',
  'TURN hides your IP from other players. If unavailable, the connection stops.':'TURN ẩn IP của bạn với người chơi khác. Nếu TURN không hoạt động, kết nối sẽ dừng.',
  'Group password':'Mật khẩu nhóm',
  'Incorrect group password.':'Mật khẩu nhóm không đúng.',
  'Relay configuration incomplete. Ask the administrator to check the Worker settings.':'Máy chủ chuyển tiếp chưa được cấu hình đầy đủ. Nhờ quản trị viên kiểm tra cài đặt Worker.',
  'Too many requests. Try again in a minute.':'Quá nhiều yêu cầu. Hãy thử lại sau một phút.',
  'TURN credentials unavailable. Ask the administrator to check the TURN key.':'Không lấy được thông tin kết nối TURN. Nhờ quản trị viên kiểm tra khóa TURN.',
  'Room code':'Mã phòng','Connect':'Kết nối','Copy code':'Sao chép mã',
  'Preparing connection…':'Đang chuẩn bị kết nối…','Connecting…':'Đang kết nối…',
  'Anyone with this code can join until you disconnect.':'Ai có mã cũng vào được đến khi bạn ngắt kết nối.',
  'Enter waiting room':'Vào phòng chờ','Join the table':'Vào bàn chơi','Cancel queue':'Hủy xếp hàng',
  'Join next match':'Đăng ký ván sau','Switch view':'Đổi góc nhìn',
  'Shared chat':'Trò chuyện chung','Waiting room only':'Riêng phòng chờ',
  'Leaving the table forfeits your seat for this match. Continue?':'Bạn sẽ rời ván hiện tại và chỉ có thể vào lại bàn khi ván kết thúc. Tiếp tục?',
  'Overview':'Toàn cảnh','Rear view':'Sau lưng',
  'Waiting room':'Phòng chờ','Match in progress':'Ván đang diễn ra','Table full':'Bàn đã đầy',
  'Your position · {name}':'Vị trí của bạn · {name}',
  'You will join automatically when a lobby seat opens.':'Bạn sẽ tự động vào bàn khi sảnh có chỗ trống.',
  'Could not join. Check the code and try again.':'Không thể vào phòng. Kiểm tra mã và thử lại.',
  'Room service unavailable. Try again.':'Không thể tạo mã phòng. Hãy thử lại.',
  'Close':'Đóng','{name} chat':'Trò chuyện · {name}','No messages yet.':'Chưa có tin nhắn.',
  'Press Enter to type':'Nhấn Enter để nhập','Chat paused':'Tạm dừng trò chuyện','Message':'Tin nhắn','Send':'Gửi',
  'You can speak':'Bạn có thể nói','Listen only':'Chỉ nghe','Disconnect microphone':'Ngắt kết nối mic',
  'Enable microphone':'Bật mic','Microphone mode':'Chế độ mic','Toggle':'Bật / tắt','Hold to speak':'Giữ để nói',
  'Mix four loudest speakers per listener':'Chỉ phát bốn giọng to nhất cho mỗi người nghe',
  'Use headphones to avoid echo. The host mixes all voice channels.':'Dùng tai nghe để tránh tiếng vọng. Chủ phòng trộn âm thanh từ tất cả các kênh.',
  'Practice':'Chơi thử','Connected':'Đã kết nối','Return to lobby':'Về phòng chờ',
  'Ending this room disconnects everyone.':'Đóng phòng sẽ ngắt kết nối của tất cả người chơi.',
  'End room':'Đóng phòng','Leave room':'Rời phòng','Main menu':'Trình đơn chính',
  'Host disconnected':'Chủ phòng đã ngắt kết nối',
  'The room has closed. Ask the host for a new invitation to play again.':'Phòng đã đóng. Hãy xin chủ phòng mã mời mới để chơi lại.',
  'Microphone unavailable. Check browser permission and use HTTPS or localhost. You can still listen and type.':'Không thể dùng mic. Hãy kiểm tra quyền truy cập và dùng HTTPS hoặc localhost. Bạn vẫn có thể nghe và nhắn tin.',
  'This browser could not open WebRTC audio.':'Trình duyệt không thể mở âm thanh WebRTC.',
  'Discuss your suspicions and nominate a suspect.':'Thảo luận và đề cử người bạn nghi là sói.',
  'Exile {name} or let them stay?':'Đuổi hay giữ {name} lại?',
  '{name} was exiled · {role}':'{name} đã bị đuổi · {role}',
  '{name} was spared.':'{name} được tha.',
  '{name} was taken by the pack.':'{name} đã bị sói cắn.',
  '{name} is {role}.':'{name} là {role}.'
}
export type TextKey=keyof typeof vi
export function translate(lang:Language,key:TextKey,name='',role=''){
  const text=lang==='vi'?vi[key]:key
  return text.replace('{name}',()=>name).replace('{role}',()=>role)
}
// Older peers send announcements as English text. Map only complete, known
// game messages, never player-authored chat or connection codes.
const notices:{key:TextKey,prefix:string,suffix:string,role?:TextKey}[]=[]
function notice(key:TextKey,role?:TextKey){
  const [prefix,suffix]=translate('en',key,'{name}',role).split('{name}')
  notices.push({key,prefix,suffix,role})
}
notice('Exile {name} or let them stay?')
notice('{name} was shot.')
notice('Deaths last night · {name}')
notice('{name} was spared.')
notice('{name} was taken by the pack.')
for(const result of readings)notice('{name} · {role}',result)
for(const role of roles){
  notice('{name} was exiled · {role}',role)
  notice('{name} is {role}.',role)
}
// Split the translated template, not the player's name, which may also occur in the prose.
export function noticeParts(lang:Language,key:TextKey,name='',role?:TextKey,causes?:TextKey[]){
  let template=translate(lang,key,'{name}',role&&translate(lang,role))
  if(causes)template=template.replace('{causes}',new Intl.ListFormat(lang).format(causes.map(c=>translate(lang,c))))
  const [before,after]=template.split('{name}')
  return {before,name:after===undefined?'':name,after:after??''}
}
export function announcementParts(lang:Language,line:string){
  if(Object.hasOwn(vi,line))return noticeParts(lang,line as TextKey)
  for(const {key,prefix,suffix,role} of notices){
    if(line.startsWith(prefix)&&line.endsWith(suffix)){
      const name=line.slice(prefix.length,line.length-suffix.length)
      if(name){
        const parts=noticeParts(lang,key,name,role)
        if(key==='{name} · {role}'&&role)return {...parts,reading:role}
        return parts
      }
    }
  }
  return {before:line,name:'',after:''}
}
export function announcement(lang:Language,line:string){
  const {before,name,after}=announcementParts(lang,line)
  return before+name+after
}
export function chatLine(lang:Language,line:string){
  return line.replace(/^\[(Waiting room|Everyone|Ghosts|Pack|Village|Lovers|Interrogation)\] /,(_,channel:TextKey)=>'['+translate(lang,channel)+'] ')
}

import Activity from 'lucide-react-native/icons/activity';
import Back from 'lucide-react-native/icons/arrow-left';
import Ask from 'lucide-react-native/icons/hand';
import Battery from 'lucide-react-native/icons/battery';
import Bell from 'lucide-react-native/icons/bell-ring';
import Work from 'lucide-react-native/icons/briefcase';
import Car from 'lucide-react-native/icons/car';
import Check from 'lucide-react-native/icons/check';
import CheckIn from 'lucide-react-native/icons/circle-check';
import Down from 'lucide-react-native/icons/chevron-down';
import Next from 'lucide-react-native/icons/chevron-right';
import Copy from 'lucide-react-native/icons/copy';
import Gym from 'lucide-react-native/icons/dumbbell';
import FlagIcon from 'lucide-react-native/icons/flag';
import Gauge from 'lucide-react-native/icons/gauge';
import Light from 'lucide-react-native/icons/lamp';
import Mail from 'lucide-react-native/icons/mail';
import Search from 'lucide-react-native/icons/search';
import Send from 'lucide-react-native/icons/send-horizontal';
import Timer from 'lucide-react-native/icons/timer';
import Buzz from 'lucide-react-native/icons/vibrate';
import Eye from 'lucide-react-native/icons/eye';
import Home from 'lucide-react-native/icons/house';
import Locate from 'lucide-react-native/icons/locate-fixed';
import Leave from 'lucide-react-native/icons/log-out';
import MapIcon from 'lucide-react-native/icons/map';
import Pin from 'lucide-react-native/icons/map-pin';
import Message from 'lucide-react-native/icons/message-circle';
import Text from 'lucide-react-native/icons/message-square';
import Directions from 'lucide-react-native/icons/navigation';
import Pause from 'lucide-react-native/icons/pause';
import Edit from 'lucide-react-native/icons/pencil';
import Phone from 'lucide-react-native/icons/phone';
import Plus from 'lucide-react-native/icons/plus';
import School from 'lucide-react-native/icons/school';
import Share from 'lucide-react-native/icons/share';
import Shop from 'lucide-react-native/icons/shopping-cart';
import Ticket from 'lucide-react-native/icons/ticket';
import Trash from 'lucide-react-native/icons/trash-2';
import Park from 'lucide-react-native/icons/tree-pine';
import Warning from 'lucide-react-native/icons/triangle-alert';
import Invite from 'lucide-react-native/icons/user-plus';
import People from 'lucide-react-native/icons/users';
import Close from 'lucide-react-native/icons/x';

const icons = {
  activity: Activity, back: Back, ask: Ask, battery: Battery, bell: Bell, work: Work, check: Check,
  checkIn: CheckIn, down: Down, next: Next, copy: Copy, gym: Gym, eye: Eye, home: Home, locate: Locate,
  leave: Leave, map: MapIcon, pin: Pin, message: Message, text: Text, directions: Directions, pause: Pause,
  edit: Edit, phone: Phone, plus: Plus, school: School, share: Share, shop: Shop, ticket: Ticket,
  trash: Trash, park: Park, warning: Warning, invite: Invite, people: People, close: Close,
  car: Car, gauge: Gauge, light: Light, mail: Mail, send: Send, buzz: Buzz, flag: FlagIcon, search: Search, timer: Timer,
};

export type IconName = keyof typeof icons;

/** Icons are always next to a label or inside a labelled button, so screen readers skip them. */
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  const Glyph = icons[name];
  return <Glyph size={size} color={color} strokeWidth={2} accessible={false} />;
}

import Bell from 'lucide-react-native/icons/bell';
import Ring from 'lucide-react-native/icons/bell-ring';
import Work from 'lucide-react-native/icons/briefcase';
import Bus from 'lucide-react-native/icons/bus';
import Calendar from 'lucide-react-native/icons/calendar';
import Car from 'lucide-react-native/icons/car';
import Check from 'lucide-react-native/icons/check';
import Down from 'lucide-react-native/icons/chevron-down';
import Back from 'lucide-react-native/icons/chevron-left';
import Next from 'lucide-react-native/icons/chevron-right';
import CheckIn from 'lucide-react-native/icons/circle-check';
import Clock from 'lucide-react-native/icons/clock';
import Copy from 'lucide-react-native/icons/copy';
import Gym from 'lucide-react-native/icons/dumbbell';
import Flag from 'lucide-react-native/icons/flag';
import Gauge from 'lucide-react-native/icons/gauge';
import Globe from 'lucide-react-native/icons/globe';
import Ask from 'lucide-react-native/icons/hand';
import Heart from 'lucide-react-native/icons/heart-pulse';
import Home from 'lucide-react-native/icons/house';
import Locate from 'lucide-react-native/icons/locate-fixed';
import Leave from 'lucide-react-native/icons/log-out';
import Trips from 'lucide-react-native/icons/luggage';
import Mail from 'lucide-react-native/icons/mail';
import MapIcon from 'lucide-react-native/icons/map';
import Pin from 'lucide-react-native/icons/map-pin';
import Message from 'lucide-react-native/icons/message-circle';
import Text from 'lucide-react-native/icons/message-square';
import Directions from 'lucide-react-native/icons/navigation';
import Look from 'lucide-react-native/icons/palette';
import Pause from 'lucide-react-native/icons/pause';
import Edit from 'lucide-react-native/icons/pencil';
import Phone from 'lucide-react-native/icons/phone';
import Plane from 'lucide-react-native/icons/plane';
import Plus from 'lucide-react-native/icons/plus';
import Live from 'lucide-react-native/icons/radio';
import School from 'lucide-react-native/icons/school';
import Search from 'lucide-react-native/icons/search';
import Send from 'lucide-react-native/icons/send-horizontal';
import Share from 'lucide-react-native/icons/share';
import Safety from 'lucide-react-native/icons/shield-check';
import Boat from 'lucide-react-native/icons/ship';
import Shop from 'lucide-react-native/icons/shopping-cart';
import Bed from 'lucide-react-native/icons/bed-double';
import Battery from 'lucide-react-native/icons/battery-low';
import Ticket from 'lucide-react-native/icons/ticket';
import Timer from 'lucide-react-native/icons/timer';
import Train from 'lucide-react-native/icons/train-front';
import Trash from 'lucide-react-native/icons/trash-2';
import Park from 'lucide-react-native/icons/tree-pine';
import Warning from 'lucide-react-native/icons/triangle-alert';
import Person from 'lucide-react-native/icons/user-round';
import Invite from 'lucide-react-native/icons/user-round-plus';
import People from 'lucide-react-native/icons/users-round';
import Buzz from 'lucide-react-native/icons/vibrate';
import Close from 'lucide-react-native/icons/x';

const icons = {
  back: Back, ask: Ask, battery: Battery, bell: Bell, ring: Ring, work: Work, check: Check, checkIn: CheckIn, down: Down, next: Next,
  copy: Copy, gym: Gym, home: Home, locate: Locate, leave: Leave, map: MapIcon, pin: Pin, message: Message, text: Text,
  directions: Directions, pause: Pause, edit: Edit, phone: Phone, plus: Plus, school: School, share: Share, shop: Shop, ticket: Ticket,
  trash: Trash, park: Park, warning: Warning, invite: Invite, people: People, person: Person, close: Close, car: Car, gauge: Gauge,
  mail: Mail, send: Send, buzz: Buzz, flag: Flag, search: Search, timer: Timer, live: Live, look: Look, safety: Safety, heart: Heart,
  trips: Trips, globe: Globe, calendar: Calendar, clock: Clock, flight: Plane, train: Train, bus: Bus, boat: Boat, stay: Bed, other: Calendar,
};

export type IconName = keyof typeof icons;

/** Icons are always next to a label or inside a labelled button, so screen readers skip them. */
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  const Glyph = icons[name];
  return <Glyph size={size} color={color} strokeWidth={1.7} accessible={false} />;
}

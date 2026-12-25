title: Design a chat
sum: Rooms, messages that never change, and phones that are sometimes offline. The trick: the push only says "there is news", the list tells the truth.
words: chat application whatsapp slack messenger room group direct message mediator history unread offline delivery order sequence number push pull low level design
code: chat chat chat
---
Two people write to each other, or many people write in a group. Messages must appear at once, in the same order for everybody, and nothing may be missing when a phone was off for an hour. The basic classes are done in five minutes. The points come from the words "order" and "offline".

> ex: The guest book in a mountain hut|Everybody writes on the next free line. Nobody tears out a page. Each regular guest has a small **bookmark** at the line up to which they have read. Whoever comes back after a month opens the book at the bookmark and reads on. It does not matter why somebody was away.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Two people or groups? | "Both." | a chat of two is a room with two members
{good} Can a message be changed or deleted? | "No." | a record, and a list that only grows
{hot} Must all see the same order? | "Yes." | the room gives numbers 1, 2, 3
{hot} What if a phone is offline? | "It gets everything later." | read on from the last number
{tcp} Do we show "3 unread"? | "Yes." | a bookmark for each member
{hot} What does a new member see? | "Only what comes after joining." | the bookmark starts at the end
{warm} Photos, "is typing", calls? | "Later." | leave out
::

## Name: one idea instead of two
Many people start with two classes, `PrivateChat` and `GroupChat`. Look at what they do: members, a list of messages, send, read. There is no difference, except that one has two members. So one class `Room` is enough.

::cells The book of the room "Trip"
row line: 1, 2, 3, 4, 5, :gap
row text: Hi all, Sunday?, Yes!, 9 o'clock, Good
ptr 2: Cara read this
ptr 4: Ben read this
note: Cara has 2 unread messages: 5 lines minus bookmark 3.
::

## Draw
::uml The classes
Chat:hl@0,0 | - rooms: Map of name to Room | - online: Map of name to Phones | + room(name, members): Room | + direct(a, b): Room | + send(from, room, text) | + connect(phone)
Room:new@1.7,0 | - messages: List | - readUpTo: Map | + append(from, text) | + after(who, number): List | + unread(who): int
record Message:ok@1.7,1.8 | + number: int | + from: String | + text: String
Phone@0,1.8 | - shownUpTo: Map | + news(room)
Chat *--> 0..* Room
Chat o--> 0..* Phone: tells
Room *--> 0..* Message
Phone ..> Room: asks for the rest
::

`Chat` is a [Mediator](mediator.html): the people never talk to each other directly, only through the room.

## Draw: the push is only a hint
The first idea is to send the message itself to all phones. But look what can happen when two people write at the same time:

::lanes Message 8 overtakes message 7
x: 0, 1, 2, 3, 4
lane Room :: 0-1 7 from Anna:ok; 1-2 8 from Ben:ok
lane Cara's phone :: 2-3 gets 8 first:hot; 3-4 gets 7 later:hot
::

And if the phone is off, the message is gone. Both problems have one answer. The chat does not send the message. It only calls "**there is news in this room**". The phone knows the last number it has shown, and asks the room: "give me everything after 6".

::useq The phone asks for what is missing
Anna:actor | c: Chat | r: Room | p: Cara's phone
0>1: send(..., "Yes!")
1>2: append
2-->1: number 7
1>3: news(r)
3>2: after("Cara", 6)
2-->3: 7, and 8 if it is there
3-->1: ok
1-->0: ok
::

Now everything is one and the same case. Two messages at once? The phone gets both, in order. One hint was lost? The next hint brings all. The phone was off for a day? It asks as soon as it is back:

::cells Ben's phone was off, then it asks once
row in the room: 1, 2, 3, 4, 5
row phone while off: 1, 2, missing:gap, missing:gap, missing:gap
row phone when back: 1, 2, 3:ok, 4:ok, 5:ok
note: Its last number is 2. So it asks for everything after 2 and gets 3, 4 and 5, in order.
::

> note: In system design this is called **push the hint, pull the data**. The list in the room is the only truth.

## Write
```java
import java.util.*;
import java.util.concurrent.*;

record Message(int number, String from, String text) { }

class Room {
    final String name;
    private final List<Message> messages = new ArrayList<>();
    private final Map<String, Integer> readUpTo = new TreeMap<>();  // member, last number

    Room(String name) { this.name = name; }

    synchronized void join(String who) { readUpTo.putIfAbsent(who, messages.size()); }
    synchronized Set<String> members() { return Set.copyOf(readUpTo.keySet()); }

    synchronized Message append(String from, String text) {
        check(from);
        Message m = new Message(messages.size() + 1, from, text);
        messages.add(m);
        readUpTo.put(from, m.number());                 // who writes has read
        return m;
    }
    synchronized List<Message> after(String who, int number) {
        check(who);
        return List.copyOf(messages.subList(number, messages.size()));
    }
    synchronized void read(String who, int number) {
        check(who);
        readUpTo.merge(who, number, Math::max);         // a bookmark never goes back
    }
    synchronized int bookmark(String who) { check(who); return readUpTo.get(who); }
    synchronized int unread(String who) { return messages.size() - bookmark(who); }

    private void check(String who) {
        if (!readUpTo.containsKey(who))
            throw new IllegalStateException(who + " is not in " + name);
    }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from threading import RLock, Thread

@dataclass(frozen=True)
class Message:
    number: int
    sender: str
    text: str

class Room:
    def __init__(self, name: str) -> None:
        self.name = name
        self._messages: list[Message] = []
        self._read_up_to: dict[str, int] = {}       # member: last number
        self._lock = RLock()

    def join(self, who: str) -> None:
        with self._lock:
            self._read_up_to.setdefault(who, len(self._messages))

    def members(self) -> set[str]:
        with self._lock:
            return set(self._read_up_to)

    def append(self, sender: str, text: str) -> Message:
        with self._lock:
            self._check(sender)
            m = Message(len(self._messages) + 1, sender, text)
            self._messages.append(m)
            self._read_up_to[sender] = m.number     # who writes has read
            return m

    def after(self, who: str, number: int) -> list[Message]:
        with self._lock:
            self._check(who)
            return self._messages[number:]

    def read(self, who: str, number: int) -> None:
        with self._lock:                            # a bookmark never goes back
            self._read_up_to[who] = max(self.bookmark(who), number)

    def bookmark(self, who: str) -> int:
        with self._lock:
            self._check(who)
            return self._read_up_to[who]

    def unread(self, who: str) -> int:
        with self._lock:
            return len(self._messages) - self.bookmark(who)

    def _check(self, who: str) -> None:
        if who not in self._read_up_to:
            raise ValueError(f"{who} is not in {self.name}")
```

The number of a message is its place in the list. So "everything after 6" is simply the end of the list from place 6 on, no search is needed.

```java
class Phone {
    interface Screen { void show(String line); }
    final String owner;
    private final Screen screen;
    private final Map<Room, Integer> shownUpTo = new HashMap<>();

    Phone(String owner, Screen screen) { this.owner = owner; this.screen = screen; }

    synchronized void news(Room room) {
        int last = shownUpTo.computeIfAbsent(room, r -> r.bookmark(owner));
        for (Message m : room.after(owner, last)) {
            screen.show(room.name + " " + m.number() + ", " + m.from() + ": " + m.text());
            last = m.number();
        }
        shownUpTo.put(room, last);
    }
}

class Chat {
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final Map<String, List<Phone>> online = new ConcurrentHashMap<>();

    Room room(String name, String... members) {
        Room room = rooms.computeIfAbsent(name, Room::new);
        for (String m : members) room.join(m);
        return room;
    }
    Room direct(String a, String b) {
        return a.compareTo(b) < 0 ? room(a + "+" + b, a, b) : room(b + "+" + a, a, b);
    }
    void send(String from, Room room, String text) {
        room.append(from, text);
        for (String member : room.members())
            for (Phone p : online.getOrDefault(member, List.of())) p.news(room);
    }
    void connect(Phone p) {
        online.computeIfAbsent(p.owner, o -> new CopyOnWriteArrayList<>()).add(p);
        for (Room r : new TreeMap<>(rooms).values())
            if (r.members().contains(p.owner)) p.news(r);
    }
    void disconnect(Phone p) { online.getOrDefault(p.owner, new ArrayList<>()).remove(p); }
}
```
```python
class Phone:
    def __init__(self, owner: str, screen: Callable[[str], None]) -> None:
        self.owner = owner
        self._screen = screen
        self._shown_up_to: dict[str, int] = {}
        self._lock = RLock()

    def news(self, room: Room) -> None:
        with self._lock:
            last = self._shown_up_to.get(room.name)
            if last is None:
                last = room.bookmark(self.owner)
            for m in room.after(self.owner, last):
                self._screen(f"{room.name} {m.number}, {m.sender}: {m.text}")
                last = m.number
            self._shown_up_to[room.name] = last

class Chat:
    def __init__(self) -> None:
        self._rooms: dict[str, Room] = {}
        self._online: dict[str, list[Phone]] = {}
        self._lock = RLock()

    def room(self, name: str, *members: str) -> Room:
        with self._lock:
            room = self._rooms.setdefault(name, Room(name))
        for m in members:
            room.join(m)
        return room

    def direct(self, a: str, b: str) -> Room:
        return self.room("+".join(sorted((a, b))), a, b)

    def send(self, sender: str, room: Room, text: str) -> None:
        room.append(sender, text)
        for member in room.members():
            for p in list(self._online.get(member, [])):
                p.news(room)

    def connect(self, p: Phone) -> None:
        with self._lock:
            self._online.setdefault(p.owner, []).append(p)
            rooms = [self._rooms[name] for name in sorted(self._rooms)]
        for r in rooms:
            if p.owner in r.members():
                p.news(r)

    def disconnect(self, p: Phone) -> None:
        with self._lock:
            self._online[p.owner].remove(p)
```

`direct` sorts the two names. So Ben writing to Anna and Anna writing to Ben land in the same room. Now a small evening:

```java
Chat chat = new Chat();
Room trip = chat.room("Trip", "Anna", "Ben", "Cara");
Phone bens = new Phone("Ben", line -> System.out.println("  Ben's phone: " + line));
chat.connect(bens);
chat.send("Anna", trip, "Sunday at 9?");
chat.send("Anna", chat.direct("Anna", "Ben"), "Bring the map");
chat.disconnect(bens);
chat.send("Cara", trip, "Good");
System.out.println("Ben is back");
chat.connect(bens);
System.out.println("Ben has " + trip.unread("Ben") + " unread");
trip.read("Ben", 2);
System.out.println("Ben has " + trip.unread("Ben") + " unread");
try { chat.send("Dev", trip, "Me too!"); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }

Room busy = chat.room("Busy", "Eve", "Finn", "w0", "w1", "w2", "w3");
List<String> one = new ArrayList<>(), two = new ArrayList<>();
chat.connect(new Phone("Eve", one::add));
chat.connect(new Phone("Finn", two::add));
Thread[] writers = new Thread[4];
for (int w = 0; w < 4; w++) {
    String name = "w" + w;
    writers[w] = new Thread(() -> {
        for (int i = 0; i < 250; i++) chat.send(name, busy, "text " + i);
    });
    writers[w].start();
}
for (Thread w : writers) w.join();
System.out.println(one.size() + " lines, same order: " + (one.equals(two) ? "yes" : "no"));
```
```python
chat = Chat()
trip = chat.room("Trip", "Anna", "Ben", "Cara")
bens = Phone("Ben", lambda line: print("  Ben's phone:", line))
chat.connect(bens)
chat.send("Anna", trip, "Sunday at 9?")
chat.send("Anna", chat.direct("Anna", "Ben"), "Bring the map")
chat.disconnect(bens)
chat.send("Cara", trip, "Good")
print("Ben is back")
chat.connect(bens)
print("Ben has", trip.unread("Ben"), "unread")
trip.read("Ben", 2)
print("Ben has", trip.unread("Ben"), "unread")
try:
    chat.send("Dev", trip, "Me too!")
except ValueError as error:
    print(error)

busy = chat.room("Busy", "Eve", "Finn", "w0", "w1", "w2", "w3")
one: list[str] = []
two: list[str] = []
chat.connect(Phone("Eve", one.append))
chat.connect(Phone("Finn", two.append))

def write_all(name: str) -> None:
    for i in range(250):
        chat.send(name, busy, f"text {i}")

writers = [Thread(target=write_all, args=(f"w{w}",)) for w in range(4)]
for w in writers:
    w.start()
for w in writers:
    w.join()
print(f"{len(one)} lines, same order: {'yes' if one == two else 'no'}")
```
```text
  Ben's phone: Trip 1, Anna: Sunday at 9?
  Ben's phone: Anna+Ben 1, Anna: Bring the map
Ben is back
  Ben's phone: Trip 2, Cara: Good
Ben has 2 unread
Ben has 0 unread
Dev is not in Trip
1000 lines, same order: yes
```

Look at the third line of Ben's phone: the message came while the phone was off, and no extra code was needed for it.

## Change
**Two locks, two jobs.** The room is locked while a line is added, so numbers have no gaps. Each phone has its own lock while it fetches, so it shows every line once. Nobody holds the lock of a room while a phone is called.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} "Read by Ben" with two ticks | the bookmarks are already there: all members at 7 or more have read message 7
{good} "Anna is typing" | a short hint to the phones that is **not** stored in the list
{tcp} Photos | a message gets a kind: text or a link to a file. The room does not care
{tcp} Delete a message | a new line "7 is deleted". The list still only grows, and offline phones hear it too
{warm} Somebody leaves the group | end the bookmark at that number: old lines yes, new ones no
{hot} Millions of rooms on many servers | one server is the owner of a room and gives the numbers
::

## How to say it
> "A direct chat is just a room with two members. The room keeps a list that only grows and gives every message a number. When something is added, the online phones get a hint, and each phone fetches everything after the last number it has shown. So order, lost hints and offline phones are all the same case. Unread is the size of the list minus the bookmark of the member."

## The official words
| They say | It means |
| **Sequence number** | The number that the room gives to each message |
| **Offline delivery** | Messages that arrive after the phone is back |
| **Read receipt** | The sign that somebody has read a message |
| **Append-only log** | A list that only grows at the end |
| **Mediator pattern** | People talk to the room, never directly to each other |
| **Persistence** | Storing messages so that they survive a restart |

!! One class for private chats and groups: a room with members.
!! The room numbers the messages. The number gives order and bookmark.
!! Push a hint, pull the data: then offline is not a special case.

?? Why is there no class for private chats?
It would do exactly the same as a group: members, messages, send, read. A room with two members is enough.
?? Two people write at the same moment. Who decides the order?
The room. Its lock lets one message after the other into the list, and the place in the list is the number that everybody sees.
?? Why does the chat not push the message itself?
Two pushes can overtake each other, and a push to a phone that is off is lost. With a hint the phone asks for everything after its last number and gets it complete and in order.
?? How do you compute the number of unread messages?
Number of messages in the room minus the bookmark of the member. No counter must be kept.
?? How do Anna and Ben always land in the same direct room?
The name of the room is made from both names in sorted order, so it does not matter who begins.

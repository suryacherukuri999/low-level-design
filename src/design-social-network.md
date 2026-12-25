title: Design a social network
sum: Friends, posts, likes, and a page with the news of all your friends. Two small ideas make it simple: "asking back" and "one finger on each list".
words: social network facebook instagram twitter friends friendship request post like comment news feed timeline k way merge heap pull push notification privacy low level design
code: net net net
---
People become friends, write posts, like and comment. Everybody has a page with the newest posts of their friends, the **feed**. This is a favourite question, because it can be small or endless. Your first job is to make it small.

> ex: Boards beside the doors|In a house every flat has a small board beside its door. You write news on **your own** board. To learn what is new you walk along the doors of your friends and read the top note of each one. The other way would be: everybody who has news pins a copy on the boards of all friends. Much paper, but you only look at your own door.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Does friendship go both ways? | "Yes, and the other person must agree." | a request, then both sides change together
{hot} What is in the feed? | "Newest posts of my friends, 20 at a time." | many sorted lists, one sorted result
{good} Who may see a post? | "Only friends." | one check in one place
{good} How often can I like a post? | "Once." | a set of names, not a counter
{tcp} Who is told about what? | "Requests, likes and comments." | a listener for notices
{warm} Photos, groups, adverts? | "Leave them out." | name them, go on
::

## Draw: becoming friends
::state What is between Anna and Ben
s:start@0,0 | nothing@1,0 | asked:hl@2.4,0 | friends:ok@3.8,0
s > nothing
nothing > asked: Anna asks
asked > friends: Ben asks back
asked > nothing: Ben says no
friends > nothing: one of them ends it
::

Here is a trick that saves a method. "Accept" is nothing else than **asking back**. If Ben asks Anna, and Anna has already asked Ben, both want it: they are friends. So one method `ask(from, to)` is enough. It also answers a question that interviewers like: "what if both press the button in the same second?" Then the second one simply counts as the answer.

::useq Both ask in the same second
Anna:actor | net: Network | Ben:actor
0>1: ask("Anna", "Ben")
1>1: stored as a request
1-->0: ok
2>1: ask("Ben", "Anna")
1>1: Anna asked before: friends
1-->2: ok
::

::uml The classes
Network:hl@0,0.4 | - friends: Map of name to Set | - asked: Map of name to Set | - walls: Map of name to List | + ask(from, to) | + post(author, text): Post | + feed(who, n): List | + like(who, post) | + comment(who, post, text)
Post:new@1.7,0 | + number: long | + author, text | - likes: Set of names | - comments: List
interface Notice:new@1.7,1.6 | + tell(who, text)
Network *--> 0..* Post
Network --> 1 Notice: tells
::

Every post gets a number that grows by one. Bigger means newer. This is safer than the time of day, because two posts can have the same millisecond.

## Draw: the feed
Each friend has a list of posts, and each list is already sorted, because new posts are added at the end. You want the newest 4 of all lists together. You could throw all posts in one big list and sort it. But a friend may have 5,000 posts, and you need four.

Better: put **one finger on the newest post of each friend**. Take the biggest number under your fingers, and move only this finger one step back.

::cells The walls of three friends, newest first
row Ben: 9:ok, 4, 1
row Cara: 8:ok, 7:ok, 2
row Dev: 5:ok, 3
note: The four newest are 9, 8, 7, 5. You look at 6 posts, however long the lists are.
::

::steps Which finger moves
fingers on 9, 8, 5 | take 9, Ben's finger goes to 4 | 9
fingers on 4, 8, 5 | take 8, Cara's finger goes to 7 | 9 8
fingers on 4, 7, 5 | take 7, Cara's finger goes to 2 | 9 8 7
fingers on 4, 2, 5 | take 5, done | 9 8 7 5
::

"Give me the biggest of these" is the job of a **heap** (Java: `PriorityQueue`, Python: `heapq`). With 200 friends it holds 200 fingers, no matter how many posts exist.

## Write
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.BiConsumer;

record Comment(String who, String text) { }

class Post {
    final long number;                      // bigger is newer
    final String author, text;
    private final Set<String> likes = ConcurrentHashMap.newKeySet();
    private final List<Comment> comments = new CopyOnWriteArrayList<>();

    Post(long number, String author, String text) {
        this.number = number;
        this.author = author;
        this.text = text;
    }
    boolean like(String who) { return likes.add(who); }     // false: did it before
    void comment(Comment c) { comments.add(c); }
    int likes() { return likes.size(); }
}

record Finger(List<Post> wall, int at) {
    Post post() { return wall.get(at); }
}
```
```python
import heapq
from collections.abc import Callable
from dataclasses import dataclass
from itertools import islice
from threading import RLock, Thread

@dataclass(frozen=True)
class Comment:
    who: str
    text: str

class Post:
    def __init__(self, number: int, author: str, text: str) -> None:
        self.number = number                # bigger is newer
        self.author = author
        self.text = text
        self._likes: set[str] = set()
        self._comments: list[Comment] = []
        self._lock = RLock()

    def like(self, who: str) -> bool:       # False: did it before
        with self._lock:
            new = who not in self._likes
            self._likes.add(who)
            return new

    def comment(self, c: Comment) -> None:
        with self._lock:
            self._comments.append(c)

    def likes(self) -> int:
        with self._lock:
            return len(self._likes)
```

Now the network. Look at `ask`: both sides of the friendship change inside **one** lock. So nobody ever sees "Anna is a friend of Ben, but Ben is not a friend of Anna".

```java
class Network {
    private final Map<String, Set<String>> friends = new HashMap<>();
    private final Map<String, Set<String>> asked = new HashMap<>();
    private final Map<String, List<Post>> walls = new HashMap<>();
    private final BiConsumer<String, String> notice;
    private long lastNumber = 0;

    Network(BiConsumer<String, String> notice) { this.notice = notice; }

    synchronized void join(String name) {
        friends.put(name, new HashSet<>());
        asked.put(name, new HashSet<>());
        walls.put(name, new ArrayList<>());
    }
    void ask(String from, String to) {
        boolean both;
        synchronized (this) {
            if (friends.get(from).contains(to)) return;
            both = asked.get(to).remove(from);
            if (both) {
                friends.get(from).add(to);
                friends.get(to).add(from);
            } else asked.get(from).add(to);
        }
        String text = both ? " is your friend now" : " wants to be your friend";
        notice.accept(to, from + text);
    }
    synchronized boolean areFriends(String a, String b) {
        return friends.get(a).contains(b);
    }

    synchronized Post post(String author, String text) {
        Post p = new Post(++lastNumber, author, text);
        walls.get(author).add(p);
        return p;
    }
    synchronized List<Post> feed(String who, int n) {
        var fingers = new PriorityQueue<Finger>(
            Comparator.comparing((Finger f) -> f.post().number).reversed());
        for (String friend : friends.get(who)) {
            List<Post> wall = walls.get(friend);
            if (!wall.isEmpty()) fingers.add(new Finger(wall, wall.size() - 1));
        }
        List<Post> feed = new ArrayList<>();
        while (feed.size() < n && !fingers.isEmpty()) {
            Finger f = fingers.poll();
            feed.add(f.post());
            if (f.at() > 0) fingers.add(new Finger(f.wall(), f.at() - 1));
        }
        return feed;
    }
    void like(String who, Post p) {
        checkMaySee(who, p);
        if (p.like(who)) notice.accept(p.author, who + " likes: " + p.text);
    }
    void comment(String who, Post p, String text) {
        checkMaySee(who, p);
        p.comment(new Comment(who, text));
        notice.accept(p.author, who + " wrote: " + text);
    }
    private void checkMaySee(String who, Post p) {
        if (!who.equals(p.author) && !areFriends(who, p.author))
            throw new IllegalStateException(who + " may not see this");
    }
}
```
```python
class Network:
    def __init__(self, notice: Callable[[str, str], None]) -> None:
        self._friends: dict[str, set[str]] = {}
        self._asked: dict[str, set[str]] = {}
        self._walls: dict[str, list[Post]] = {}
        self._notice = notice
        self._last_number = 0
        self._lock = RLock()

    def join(self, name: str) -> None:
        with self._lock:
            self._friends[name] = set()
            self._asked[name] = set()
            self._walls[name] = []

    def ask(self, who: str, to: str) -> None:
        with self._lock:
            if to in self._friends[who]:
                return
            both = who in self._asked[to]
            if both:
                self._asked[to].remove(who)
                self._friends[who].add(to)
                self._friends[to].add(who)
            else:
                self._asked[who].add(to)
        text = " is your friend now" if both else " wants to be your friend"
        self._notice(to, who + text)

    def are_friends(self, a: str, b: str) -> bool:
        with self._lock:
            return b in self._friends[a]

    def post(self, author: str, text: str) -> Post:
        with self._lock:
            self._last_number += 1
            p = Post(self._last_number, author, text)
            self._walls[author].append(p)
            return p

    def feed(self, who: str, n: int) -> list[Post]:
        with self._lock:
            walls = [reversed(self._walls[f]) for f in self._friends[who]]
            newest_first = heapq.merge(*walls, key=lambda p: -p.number)
            return list(islice(newest_first, n))

    def like(self, who: str, p: Post) -> None:
        self._check_may_see(who, p)
        if p.like(who):
            self._notice(p.author, f"{who} likes: {p.text}")

    def comment(self, who: str, p: Post, text: str) -> None:
        self._check_may_see(who, p)
        p.comment(Comment(who, text))
        self._notice(p.author, f"{who} wrote: {text}")

    def _check_may_see(self, who: str, p: Post) -> None:
        if who != p.author and not self.are_friends(who, p.author):
            raise ValueError(f"{who} may not see this")
```

Python already has the "fingers" in its library: `heapq.merge` joins sorted lists one element at a time, and `islice` stops after `n`. In Java you write it by hand.

```java
Network net = new Network((who, text) -> System.out.println("  to " + who + ": " + text));
for (String name : List.of("Anna", "Ben", "Cara", "Dev")) net.join(name);
net.ask("Anna", "Ben");
net.ask("Ben", "Anna");
net.ask("Anna", "Cara");
net.ask("Cara", "Anna");
net.post("Ben", "I have a new bike");
Post cake = net.post("Cara", "The cake is ready");
net.post("Dev", "Hello");
net.post("Ben", "It rains");
for (Post p : net.feed("Anna", 2)) System.out.println(p.author + ": " + p.text);
net.like("Anna", cake);
net.like("Anna", cake);
net.comment("Anna", cake, "I am coming!");
try { net.like("Dev", cake); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }

Network quiet = new Network((who, text) -> { });
for (int i = 0; i < 500; i++) { quiet.join("a" + i); quiet.join("b" + i); }
Thread left = new Thread(() -> {
    for (int i = 0; i < 500; i++) quiet.ask("a" + i, "b" + i);
});
Thread right = new Thread(() -> {
    for (int i = 0; i < 500; i++) quiet.ask("b" + i, "a" + i);
});
left.start(); right.start();
left.join(); right.join();
int pairs = 0;
for (int i = 0; i < 500; i++) if (quiet.areFriends("a" + i, "b" + i)) pairs++;
System.out.println(pairs + " of 500 pairs are friends");
```
```python
net = Network(lambda who, text: print(f"  to {who}: {text}"))
for name in ("Anna", "Ben", "Cara", "Dev"):
    net.join(name)
net.ask("Anna", "Ben")
net.ask("Ben", "Anna")
net.ask("Anna", "Cara")
net.ask("Cara", "Anna")
net.post("Ben", "I have a new bike")
cake = net.post("Cara", "The cake is ready")
net.post("Dev", "Hello")
net.post("Ben", "It rains")
for p in net.feed("Anna", 2):
    print(f"{p.author}: {p.text}")
net.like("Anna", cake)
net.like("Anna", cake)
net.comment("Anna", cake, "I am coming!")
try:
    net.like("Dev", cake)
except ValueError as error:
    print(error)

quiet = Network(lambda who, text: None)
for i in range(500):
    quiet.join(f"a{i}")
    quiet.join(f"b{i}")

def ask_all(one: str, other: str) -> None:
    for i in range(500):
        quiet.ask(f"{one}{i}", f"{other}{i}")

sides = [Thread(target=ask_all, args=pair) for pair in (("a", "b"), ("b", "a"))]
for side in sides:
    side.start()
for side in sides:
    side.join()
pairs = sum(quiet.are_friends(f"a{i}", f"b{i}") for i in range(500))
print(pairs, "of 500 pairs are friends")
```
```text
  to Ben: Anna wants to be your friend
  to Anna: Ben is your friend now
  to Cara: Anna wants to be your friend
  to Anna: Cara is your friend now
Ben: It rains
Cara: The cake is ready
  to Cara: Anna likes: The cake is ready
  to Cara: Anna wrote: I am coming!
Dev may not see this
500 of 500 pairs are friends
```

## Change: copy or collect?
In this design the feed is **collected when somebody looks** (pull). The other way is to copy each new post to the feeds of all friends (push), like the notes on the doors.

::stack Collect or copy
cols: | collect when reading | copy when writing
{tcp} write one post | 1 write | 1 write for each friend
{tcp} open the feed, 200 friends | look at 200 walls | read one ready list
{good} friendship ends | posts disappear at once | old copies must be removed
{hot} good for | one program, people with few friends | very many readers
::

For this interview collecting is right: no copies, nothing can differ. How very big sites mix both ways is a question of system design, not of classes.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Best posts first, not the newest | take the newest 200, then sort them with a rule object, see [Strategy](strategy.html)
{good} "Love" and "sad", not only like | the set of names becomes a map from name to kind
{tcp} "Only close friends may see it" | each post gets a rule, `checkMaySee` asks it
{warm} Next page of the feed | "20 posts with a number below 73"
{hot} Followers instead of friends | one direction only: `ask` needs no answer
::

## How to say it
> "Friendship has two sides, so both sets change under one lock. Accepting is asking back, which also solves the case that both ask at the same time. Every person has a wall, a list that is sorted by itself. For the feed I put the newest post of each friend into a heap, take the biggest, and move on in that list only. So I look at about as many posts as I show, plus one per friend."

## The official words
| They say | It means |
| **Timeline, news feed** | Other names for the page with the newest posts |
| **K-way merge** | Joining many sorted lists into one: the finger trick |
| **Pull model, push model** | Collect when reading, or copy when writing |
| **Priority queue** | Another name for the heap: it always gives the biggest first |
| **Undirected graph** | People as points, friendships as lines that go both ways |
| **Pagination** | Giving the feed in pages of 20 posts |

!! Accepting a request is asking back. One method, no race.
!! The feed joins sorted lists: one finger per friend, always take the newest.
!! Likes are a set of names, and every visit goes through one check "may see".

?? Anna and Ben send each other a request in the same second. What happens?
The lock puts them in order. The first one is stored as a request, the second one finds it and counts as the answer. They are friends.
?? Why not put all posts of all friends in one list and sort it?
It works, but it touches every post ever written. With one finger per friend you touch only the posts you show, plus one for each friend.
?? Why does a post have a number and not only a time?
Two posts can have the same time, and clocks can jump. A number that grows by one gives a clear order.
?? What is the difference between collecting and copying?
Collecting reads the walls of all friends when somebody opens the feed. Copying writes each new post into the feed of every friend. The first makes writing cheap, the second makes reading cheap.
?? Where is it checked that Dev may not like Cara's post?
In one private method that `like` and `comment` both call. If the rule changes, there is one place to change.

title: Eight more patterns you will really use
sum: They are not in the famous book of 1994, but you meet them in nearly every program at work and in most interview answers.
words: additional patterns null object repository mvc dependency injection specification game loop thread pool producer consumer enterprise patterns layers
code: small
---
The famous book of 1994 describes 23 patterns. Programs have grown since then, and other good ideas got names too. This chapter shows the ones that come up in interviews and in daily work.

> ex: Words that came later|An old cookbook explains boiling, baking and frying. It does not mention the microwave, but every kitchen has one today. The patterns of this chapter are such later additions: not in the old book, but in every kitchen.

## Where they live in a program
Most programs have the same floors: a screen, somebody who takes the wishes, the rules, and the storage. Each new pattern has its place there. Click a box to go to its lesson.

::flow One program and the patterns in it
Screen:c@0,0 | Controller:s@1,0 | Service:hl@2,0 | Null object:p@3,0
Dependency injection:p@2,1 | Repository:st@1,1 | Specification:p@0,1 | Database:db@1,2
Queue:q@2,2 | Workers:w@3,2
Screen > Controller: MVC
Controller > Service
Service ~> Null object
Dependency injection ~> Service
Service > Repository
Specification ~> Repository
Repository > Database
Queue > Workers
href Controller=mvc.html | Repository=repository.html | Dependency injection=dependency-injection.html | Null object=null-object.html | Specification=specification.html | Queue=producer-consumer.html | Workers=thread-pool.html
::

## The question behind each one
::stack Eight patterns, eight questions
cols: pattern | the question | signal in the task
{hot} [Dependency injection](dependency-injection.html) | Who gives an object its helpers? | "easy to test", "exchange the provider"
{hot} [Repository](repository.html) | Where do the rules get their data? | "store it in memory, later a database"
{hot} [Producer and consumer](producer-consumer.html) | What if work comes faster than it is done? | "queue", "in the background"
{hot} [Thread pool](thread-pool.html) | Who does 1,000 small jobs? | "many at the same time"
{tcp} [Null object](null-object.html) | What if there is nobody? | `if (x != null)` everywhere
{tcp} [Specification](specification.html) | How do I combine conditions? | "filter by price and rooms or ..."
{tcp} [MVC](mvc.html) | How do I separate screen and rules? | "display", "several screens"
{plain} [Game loop](game-loop.html) | What drives something that never stands still? | games, simulations
::

Red means: you need it in many design answers. One more word belongs here: the **service**. This is the class in the middle that holds the use cases ("book a seat", "cancel a booking"). You will write one in each design question.

## Four of them in 40 lines
Read this small program slowly. A cinema club writes to members whose card ends soon.

```java
import java.util.*;
import java.util.function.Predicate;

record Member(String name, String mail, int daysLeft) { }

interface Members { List<Member> find(Predicate<Member> rule); }      // repository
interface Sender { void send(String to, String text); }

class MemoryMembers implements Members {
    private final List<Member> all;
    MemoryMembers(List<Member> all) { this.all = all; }
    public List<Member> find(Predicate<Member> rule) {
        return all.stream().filter(rule).toList();
    }
}
class NoSender implements Sender {                                    // null object
    public void send(String to, String text) { }
}

class ReminderService {
    private final Members members;
    private final Sender sender;
    ReminderService(Members members, Sender sender) {             // dependency injection
        this.members = members; this.sender = sender;
    }
    int remind() {
        Predicate<Member> endsSoon = m -> m.daysLeft() < 7;           // specification
        Predicate<Member> hasMail = m -> !m.mail().isEmpty();
        List<Member> found = members.find(endsSoon.and(hasMail));
        for (Member m : found)
            sender.send(m.mail(), "Your card ends in " + m.daysLeft() + " days");
        return found.size();
    }
}

Members club = new MemoryMembers(List.of(new Member("Anna", "anna@example.com", 3),
        new Member("Ben", "ben@example.com", 90), new Member("Cara", "", 2)));
new ReminderService(club, (to, text) -> System.out.println(to + ": " + text)).remind();
int dry = new ReminderService(club, new NoSender()).remind();
System.out.println("dry run: " + dry + " mail");
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol

@dataclass(frozen=True)
class Member:
    name: str
    mail: str
    days_left: int

class Members(Protocol):  # repository
    def find(self, rule: Callable[[Member], bool]) -> list[Member]: ...

class Sender(Protocol):
    def send(self, to: str, text: str) -> None: ...

class MemoryMembers:
    def __init__(self, members: list[Member]) -> None:
        self._all = members
    def find(self, rule: Callable[[Member], bool]) -> list[Member]:
        return [m for m in self._all if rule(m)]

class PrintSender:
    def send(self, to: str, text: str) -> None:
        print(f"{to}: {text}")

class NoSender:  # null object
    def send(self, to: str, text: str) -> None:
        pass

def ends_soon(m: Member) -> bool:  # specification
    return m.days_left < 7

def has_mail(m: Member) -> bool:
    return bool(m.mail)

class ReminderService:
    def __init__(self, members: Members, sender: Sender) -> None:  # dependency injection
        self._members = members
        self._sender = sender

    def remind(self) -> int:
        found = self._members.find(lambda m: ends_soon(m) and has_mail(m))
        for m in found:
            self._sender.send(m.mail, f"Your card ends in {m.days_left} days")
        return len(found)

club = MemoryMembers([
    Member("Anna", "anna@example.com", 3),
    Member("Ben", "ben@example.com", 90),
    Member("Cara", "", 2),
])
ReminderService(club, PrintSender()).remind()
print(f"dry run: {ReminderService(club, NoSender()).remind()} mail")
```
```text
anna@example.com: Your card ends in 3 days
dry run: 1 mail
```

::uml The service knows only two interfaces
ReminderService:hl@1.2,0 | - members: Members | - sender: Sender | + remind(): int
interface Members@0.4,1 | + find(rule): List
interface Sender@2,1 | + send(to, text)
MemoryMembers@0,2 | - all: List
DatabaseMembers:dim@1,2
PrintSender@1.9,2
NoSender:ok@2.8,2
ReminderService o--> Members
ReminderService o--> Sender
MemoryMembers ..|> Members
DatabaseMembers ..|> Members
PrintSender ..|> Sender
NoSender ..|> Sender
::

::useq How the parts work together
s: ReminderService | m: MemoryMembers | out: PrintSender
0>1: find(ends soon and has mail)
1-->0: Anna
0>2: send(anna@..., "3 days")
2-->0: done
::

The service has no idea whether the members come from memory or from a database, and whether anybody really gets a mail. This is why it can be tested without either.

::stack One service, three sets of helpers
cols: where | members come from | mails go to
{good} Test | `MemoryMembers` with 3 people | a list that the test looks at
{tcp} Dry run | the database | `NoSender`: nobody
{plain} Real life | the database | the mail server
::

::cells Who passes the two rules?
row Member: Anna, Ben, Cara
row ends soon?: yes:ok, no:hot, yes:ok
row has mail?: yes:ok, yes:ok, no:hot
row gets a mail: Anna:ok, :dim, :dim
::

## How to learn this chapter
::steps A good order
Dependency injection and repository | you use them in every design from now on | first
Null object and specification | small and quick | then
Producer and consumer, thread pool | after the lessons about threads | then
MVC and game loop | read once, know what they are for | last
::

> tip: In an interview|Do not list pattern names. Build the thing, and mention the name in passing: "The service gets the repository through its constructor, so I can test it with a version in memory."

## The official words
| They say | It means |
| **Persistence** | Storing data so that it survives a restart |
| **Business logic** | The rules of the story, here: whose card ends soon |
| **Layered architecture** | The floors of a program: screen, service, storage |
| **Test double** | Any stand-in for tests, such as the members in memory |
| **Enterprise patterns** | Patterns for large business programs, such as the repository |

!! These patterns are younger than the famous 23, but more common in daily work.
!! Dependency injection and the repository belong in nearly every design answer.
!! A service holds one use case and knows only interfaces.

?? Why are these patterns not in the book of 1994?
They became common later, when programs with databases, web pages and many threads became normal.
?? Which two patterns should you use in nearly every design answer?
Dependency injection (helpers come from outside) and the repository (data behind an interface).
?? What does the class NoSender do in the example?
Nothing at all. It is a null object: the service can call it like any other sender, for example in a dry run.
?? Why does the service know only interfaces?
So that storage and sender can be exchanged, and tests can use simple versions in memory.
?? What is a service class?
A class that holds one use case, such as "remind members". It asks the repositories for data, applies the rules and calls the helpers.

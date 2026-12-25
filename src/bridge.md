title: Bridge: two things that vary on their own
sum: When kinds and ways multiply, keep two short lists instead of one long one, and connect them with one line.
words: bridge pattern abstraction implementation two dimensions class explosion composition driver kinds times ways strategy adapter difference
code: bad good
---
Sometimes a thing varies in **two directions at once**. A message can be *normal* or *urgent*. It can go by *SMS* or by *email*. If you make one class for each pair, the number of classes multiplies. The **bridge** pattern cuts the thing into two short lists and connects them with one line, the bridge.

> ex: Screwdrivers|You can buy 5 handles × 8 tips = 40 complete screwdrivers. Or 5 handles and 8 tips that you can put together: 13 pieces, and still every combination. The small connection between handle and tip is the bridge.

## The problem: every pair is a class
::uml Two kinds, two ways, four classes. And they repeat themselves
abstract Notice@1.5,0 | + tell(text) *
NormalSms:bad@0,1 | NormalEmail:bad@1,1 | UrgentSms:bad@2,1 | UrgentEmail:bad@3,1
NormalSms --|> Notice
NormalEmail --|> Notice
UrgentSms --|> Notice
UrgentEmail --|> Notice
::

```java
class UrgentSms {
    void tell(String text) {
        for (int i = 0; i < 2; i++) System.out.println("sms: URGENT " + text);
    }
}
class UrgentEmail {
    void tell(String text) {
        for (int i = 0; i < 2; i++) System.out.println("email [!]: URGENT " + text);
    }
}

new UrgentSms().tell("water in the cellar");
new UrgentEmail().tell("water in the cellar");
```
```python
class UrgentSms:
    def tell(self, text: str) -> None:
        for _ in range(2):
            print(f"sms: URGENT {text}")

class UrgentEmail:
    def tell(self, text: str) -> None:
        for _ in range(2):
            print(f"email [!]: URGENT {text}")

UrgentSms().tell("water in the cellar")
UrgentEmail().tell("water in the cellar")
```
```text
sms: URGENT water in the cellar
sms: URGENT water in the cellar
email [!]: URGENT water in the cellar
email [!]: URGENT water in the cellar
```

"Urgent means: write URGENT and send it twice" stands in two classes. With a third way (an app message) you need two more classes, and with a third kind three more.

::plot How the number of classes grows with 3 kinds
x: ways to send
y: classes
xt: 1=1, 2=2, 4=4, 6=6, 8=8
yt: 0=0, 6=6, 12=12, 18=18, 24=24
line one class per pair [hot]: 1 3, 8 24
line bridge [good]: 1 4, 8 11
::

## The idea: cut it in two
Ask: which part is about **what** we say, and which part is about **how** it travels?

- The *kind* (normal, urgent, weekly summary) decides about the text and how often.
- The *way* (SMS, email) only knows how to carry one text.

::uml Two short lists and one line between them
abstract Notice:hl@0.5,0 | # channel: Channel | + tell(text) *
interface Channel:hl@2.7,0 | + deliver(text)
NormalNotice@0,1 | UrgentNotice@1,1
SmsChannel@2.2,1 | EmailChannel@3.2,1
Notice o--> Channel: the bridge
NormalNotice --|> Notice
UrgentNotice --|> Notice
SmsChannel ..|> Channel
EmailChannel ..|> Channel
::

```java
interface Channel { void deliver(String text); }

class SmsChannel implements Channel {
    @Override public void deliver(String text) {
        String cut = text.length() <= 25 ? text : text.substring(0, 22) + "...";
        System.out.println("sms: " + cut);
    }
}
class EmailChannel implements Channel {
    @Override public void deliver(String text) { System.out.println("email: " + text); }
}

abstract class Notice {
    protected final Channel channel;                       // the bridge
    protected Notice(Channel channel) { this.channel = channel; }
    abstract void tell(String text);
}

class NormalNotice extends Notice {
    NormalNotice(Channel c) { super(c); }
    @Override void tell(String text) { channel.deliver(text); }
}
class UrgentNotice extends Notice {
    UrgentNotice(Channel c) { super(c); }
    @Override void tell(String text) {
        for (int i = 0; i < 2; i++) channel.deliver("URGENT " + text);
    }
}

new NormalNotice(new EmailChannel()).tell("the yearly meeting is in May");
new UrgentNotice(new SmsChannel()).tell("water in the cellar");
new UrgentNotice(t -> System.out.println("app: " + t)).tell("water!");    // a third way
```
```python
from abc import ABC, abstractmethod

class Channel(ABC):
    @abstractmethod
    def deliver(self, text: str) -> None: ...

class SmsChannel(Channel):
    def deliver(self, text: str) -> None:
        cut = text if len(text) <= 25 else text[:22] + "..."
        print(f"sms: {cut}")

class EmailChannel(Channel):
    def deliver(self, text: str) -> None:
        print(f"email: {text}")

class Notice(ABC):
    def __init__(self, channel: Channel) -> None:
        self._channel = channel  # the bridge

    @abstractmethod
    def tell(self, text: str) -> None: ...

class NormalNotice(Notice):
    def tell(self, text: str) -> None:
        self._channel.deliver(text)

class UrgentNotice(Notice):
    def tell(self, text: str) -> None:
        for _ in range(2):
            self._channel.deliver(f"URGENT {text}")

class AppChannel(Channel):  # a third way
    def deliver(self, text: str) -> None:
        print(f"app: {text}")

NormalNotice(EmailChannel()).tell("the yearly meeting is in May")
UrgentNotice(SmsChannel()).tell("water in the cellar")
UrgentNotice(AppChannel()).tell("water!")
```
```text
email: the yearly meeting is in May
sms: URGENT water in the ce...
sms: URGENT water in the ce...
app: URGENT water!
app: URGENT water!
```

The rule "twice" stands in one place. The rule "an SMS is short" stands in one place. And the app message was **one** new class that works with every kind at once.

::useq The notice decides what, the channel decides how
You:actor | n: UrgentNotice | c: SmsChannel
0>1: tell("water in the cellar")
loop [2 times]
1>2: deliver("URGENT water ...")
2>2: make it short
2-->1: done
end
1-->0: done
::

::tables Every field works, and no field needs its own class
[mixtures] kind, SMS, email, app
Normal, yes, yes, yes
Urgent, yes, yes, yes
Weekly summary, yes, yes, yes
::

## The two words of the book
The book calls the left side **abstraction** and the right side **implementation**. That sounds strange, because both sides have interfaces and classes. Remember it like this: the left side is what the **user** talks to, the right side is what does the **technical work** for it.

## Bridge, strategy, adapter
::stack They look alike. What is the reason?
cols: Pattern | Reason | When it is planned
{good} Bridge | Two lists of kinds that both grow | Before: you see the two directions
{eth} [Strategy](strategy.html) | One rule can be exchanged | Before or later. Only **one** list grows
{warm} [Adapter](adapter.html) | A strange thing must fit | After: the thing already exists
::

A simple test: if the left side has only one class, it is a strategy. If both sides have a family, it is a bridge.

## Where real programs use it
Java programs talk to databases through interfaces such as `Connection` and `Statement`, and every database maker brings a driver. Your code and the drivers grow on their own: that is the idea of a bridge. The same holds for a drawing program (shapes) on different screens (window, PDF, printer).

## When not to
If you have two kinds and one way, wait. Two lists that never grow do not need a bridge. In interviews the pattern is rare as a question, but the **idea** is strong: whenever you see names like `UrgentSms`, `UrgentEmail`, `NormalSms`, cut them in two.

> tip: The sign|A class name made of two adjectives, such as `RedBigButton` or `WeeklyPdfReport`, tells you that two directions are glued together.

## The official words
| They say | It means |
| **Dimension** | One direction in which a thing varies: kind or way |
| **Class explosion** | One class for every pair: kinds × ways |
| **Implementor** | The book's name for the interface on the right, here `Channel` |
| **Orthogonal** | Two things that vary independently of each other |
| **Decoupling** | Both lists can grow without touching each other |

!! A bridge separates two directions of change and connects them with one object reference.
!! Kinds × ways becomes kinds + ways.
!! Class names built from two adjectives are the sign that I should cut.

?? Which problem does the bridge solve?
Two directions of change that multiply, so that every pair would need its own class.
?? 4 kinds and 5 ways: how many concrete classes with and without a bridge?
Without a bridge 20, with a bridge 9.
?? What is "the bridge" in the code?
The field `channel` in the class `Notice`. It connects the two families.
?? What is the difference to a strategy?
With a strategy only one side has a family of classes. With a bridge both sides grow.
?? Which sign in a class name tells you that you may need a bridge?
A name glued from two properties, such as `UrgentSms`.

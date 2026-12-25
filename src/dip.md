title: D: point the arrows at promises
sum: Why the important code should not know the small details, who owns the interface, and the difference to dependency injection.
words: dip dependency inversion principle high level low level abstraction dependency injection interface owner inversion of control solid d constructor
code: bad good good
---
The **dependency inversion principle** has two sentences:

1. Important code should not depend on small technical details. Both should depend on an interface.
2. The interface should not follow the details. The details follow the interface.

"Depends on" means: if the other class changes, I may have to change too. (See [Dependency](dependency.html).)

> ex: The recipe and the oven|A recipe says "bake at 180 degrees for 20 minutes". It does not say "use the oven of the Miller family, model 77". So the recipe works in every kitchen. The oven maker also knows what "180 degrees" means. Both sides follow the same simple agreement.

## High and low
**High-level code** says *what* your program is about: "if the door opens at night, warn the owner". **Low-level code** says *how* a technical thing works: a siren, a text message, a database.

::uml The important class is tied to one siren
AlarmCentre:hl@0,0 | - siren: Siren | + doorOpened(hour)
Siren@1.6,0 | + howl(seconds)
AlarmCentre --> Siren: creates and knows
::

```java
class Siren {
    void howl(int seconds) { System.out.println("siren howls " + seconds + " s"); }
}

class AlarmCentre {
    private final Siren siren = new Siren();          // built in for ever

    void doorOpened(int hour) {
        if (hour >= 22 || hour < 6) siren.howl(30);
    }
}

new AlarmCentre().doorOpened(23);
```
```python
class Siren:
    def howl(self, seconds: int) -> None:
        print(f"siren howls {seconds} s")

class AlarmCentre:
    def __init__(self) -> None:
        self._siren = Siren()  # built in for ever

    def door_opened(self, hour: int) -> None:
        if hour >= 22 or hour < 6:
            self._siren.howl(30)

AlarmCentre().door_opened(23)
```
```text
siren howls 30 s
```

What happens now?

- The owner wants a text message instead. You open `AlarmCentre`, the most important class, although the rule "at night, warn" did not change.
- You want to test the rule. The siren howls through the whole office.
- The maker of the siren renames `howl` to `start`. Your important class no longer compiles.

## The cure: the important side writes the promise
`AlarmCentre` says what it needs: "somebody I can give a warning to". That is an interface with one method. Siren and phone now follow **this** interface.

::uml The arrow of the siren has turned around
zone important rules@0,0,1.4,0
zone technical details@0,1,1.4,1
AlarmCentre:hl@0,0 | - channel: WarningChannel | + doorOpened(hour)
interface WarningChannel:ok@1.4,0 | + warn(text)
SirenChannel@0.6,1 | PhoneChannel:new@1.4,1
AlarmCentre --> WarningChannel
SirenChannel ..|> WarningChannel
PhoneChannel ..|> WarningChannel
::

Look at the two zones: before, the arrow went **down**, from the rule to the siren. Now all arrows from below go **up**. That turn is the "inversion" in the name.

```java
import java.util.*;

interface WarningChannel { void warn(String text); }

class AlarmCentre {
    private final WarningChannel channel;
    AlarmCentre(WarningChannel channel) { this.channel = channel; }

    void doorOpened(int hour) {
        if (hour >= 22 || hour < 6) channel.warn("door opened at " + hour);
    }
}

class SirenChannel implements WarningChannel {
    @Override public void warn(String text) { System.out.println("siren howls 30 s"); }
}

class PhoneChannel implements WarningChannel {
    private final String number;
    PhoneChannel(String number) { this.number = number; }
    @Override public void warn(String text) {
        System.out.println("message to " + number + ": " + text);
    }
}
```
```python
from abc import ABC, abstractmethod

class WarningChannel(ABC):
    @abstractmethod
    def warn(self, text: str) -> None: ...

class AlarmCentre:
    def __init__(self, channel: WarningChannel) -> None:
        self._channel = channel

    def door_opened(self, hour: int) -> None:
        if hour >= 22 or hour < 6:
            self._channel.warn(f"door opened at {hour}")

class SirenChannel(WarningChannel):
    def warn(self, text: str) -> None:
        print("siren howls 30 s")

class PhoneChannel(WarningChannel):
    def __init__(self, number: str) -> None:
        self._number = number

    def warn(self, text: str) -> None:
        print(f"message to {self._number}: {text}")
```

The same rule with a siren, with a phone, and in a silent test:

```java
class FakeChannel implements WarningChannel {
    final List<String> texts = new ArrayList<>();
    @Override public void warn(String text) { texts.add(text); }
}

new AlarmCentre(new SirenChannel()).doorOpened(23);
new AlarmCentre(new PhoneChannel("555-0142")).doorOpened(2);

FakeChannel fake = new FakeChannel();
AlarmCentre centre = new AlarmCentre(fake);
for (int hour : new int[] {5, 6, 21, 22}) centre.doorOpened(hour);
System.out.println(fake.texts);
```
```python
class FakeChannel(WarningChannel):
    def __init__(self) -> None:
        self.texts: list[str] = []

    def warn(self, text: str) -> None:
        self.texts.append(text)

AlarmCentre(SirenChannel()).door_opened(23)
AlarmCentre(PhoneChannel("555-0142")).door_opened(2)

fake = FakeChannel()
centre = AlarmCentre(fake)
for hour in (5, 6, 21, 22):
    centre.door_opened(hour)
print("[" + ", ".join(fake.texts) + "]")
```
```text
siren howls 30 s
message to 555-0142: door opened at 2
[door opened at 5, door opened at 22]
```

The last line is a complete test of the night rule at its borders (5 yes, 6 no, 21 no, 22 yes). No siren, no phone, a thousandth of a second.

::useq The alarm centre never says the word "siren"
Door:actor | centre: AlarmCentre | channel: WarningChannel
0>1: doorOpened(23)
opt [between 22 and 6]
1>2: warn("door opened at 23")
2-->1: done
end
1-->0: done
::

## Who owns the interface?
A small question with a big effect. The interface belongs to the **important side**, and it speaks its language: `warn(text)`, not `howl(seconds)`. If you wrote an interface `SirenApi` with `howl(seconds)`, the phone would have to "howl for 30 seconds". Then you have an interface, but the details still decide.

::stack Is it really inverted?
cols: Who chose the words? | The method | Can a phone sign it?
{hot} The siren | `SirenApi.howl(seconds)` | No, that makes no sense
{good} The alarm rule | `WarningChannel.warn(text)` | Yes. A mail and a test channel too
::

## Three names that people mix up
::stack Principle, technique, tool
cols: Name | What it is | Example
{eth} Dependency **inversion** | A principle: arrows point at promises | `AlarmCentre` knows only `WarningChannel`
{good} Dependency **injection** | A technique: objects come from outside | `new AlarmCentre(new SirenChannel())`
{warm} Container | A tool that does the injection for you | Spring in Java
::

You can inject a concrete `Siren` through the constructor: that is injection **without** inversion. You get the full effect with both. More in [Dependency injection](dependency-injection.html).

## Where do the concrete classes meet?
Somebody must write `new SirenChannel()`. Do it in one place, at the very start of the program (`main`). Everything behind it sees only promises.

::flow One place knows the real names
main:hl@0,0.5
SirenChannel:s@1.3,0 | AlarmCentre:ok@1.3,1
WarningChannel:p@2.6,0.5
main > SirenChannel: 1. creates
main > AlarmCentre: 2. creates, hands it in
SirenChannel ~> WarningChannel: is a
AlarmCentre ~> WarningChannel: knows only
::

## When not to do it
Not every class needs an interface in front. `String`, a list, a `Money` record: they are stable, they need no network, and a test can simply use them. Put a promise between two classes when the thing behind it is **slow, outside of your program, or likely to change**: a database, mail, payment, the clock, random numbers.

> tip: One sentence for the interview|"The booking service gets a `PaymentProvider` in its constructor, so I can test it with a fake one and change the provider later." This shows D, injection and testing in one breath.

## The official words
| They say | It means |
| **DIP (dependency inversion principle)** | Rules and details both depend on a promise |
| **Abstraction, concretion** | The interface, and the class that does the real work |
| **Composition root** | The one place where all objects are created, here `main` |
| **Inversion of control (IoC)** | Others give you what you need, or decide when you are called |
| **Loose coupling** | The alarm rule knows a promise, not a siren |

!! Important rules and technical details both depend on a promise, not on each other.
!! The interface belongs to the important side and speaks its language.
!! I put promises in front of things that are slow, outside or likely to change, not in front of everything.

?? What are high-level and low-level code?
High-level code says what the program is about, its rules. Low-level code says how a technical thing works.
?? What exactly is "inverted"?
The arrow. Before, the rule depended on the detail. Now the detail depends on a promise that the rule owns.
?? Why is an interface with the method `howl(seconds)` not good enough?
It speaks the language of the siren. Another channel such as a phone could not sign it.
?? What is the difference between inversion and injection?
Inversion is the rule that arrows point at promises. Injection is the technique of handing objects in from outside.
?? Which things deserve an interface in front of them?
Things that are slow, outside of the program or likely to change, such as databases, mail, payment or the clock.

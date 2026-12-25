title: Facade: one button for a complicated thing
sum: How one simple class in front of many helpers makes life easier, and how it stays a facade and not a god class.
words: facade pattern simple interface subsystem hide complexity wrapper entry point service layer orchestration god class law of demeter
code: bad good
---
Behind some simple wishes there is a lot of work. "Publish my video" means: check the file, convert it, make a small picture, write subtitles, store everything, tell the followers. A **facade** is one class with one simple method that does all these steps in the right order. The word comes from buildings: the facade is the front side that everybody sees.

> ex: The button "movie night"|You press one button on the remote control. The TV goes on, the speakers wake up, the light gets dim, the blinds go down. You could do all of it by hand, in the right order. But why should every person in the family learn that?

## The problem: everybody knows the kitchen
Without a facade, each place that wants to publish a video must know all helpers and their order.

::flow Two callers, four helpers, eight lines
Web page:c@0,1.5 | Phone app:c@3,1.5
Converter:s@1.5,0 | Thumbnails:s@1.5,1 | Subtitles:s@1.5,2 | Storage:s@1.5,3
Web page > Converter
Web page > Thumbnails
Web page > Subtitles
Web page > Storage
Phone app > Converter
Phone app > Thumbnails
Phone app > Subtitles
Phone app > Storage
::

```java
class Converter { String toMp4(String file) { return file.replace(".mov", ".mp4"); } }
class Thumbnails { String from(String video) { return video + ".jpg"; } }
class Subtitles { String listen(String video) { return video + ".srt"; } }
class Storage {
    void save(String... files) {
        System.out.println("saved " + String.join(", ", files));
    }
}

class WebPage {
    void onPublish(String file) {
        String video = new Converter().toMp4(file);
        String picture = new Thumbnails().from(video);
        String text = new Subtitles().listen(video);
        new Storage().save(video, picture, text);
    }
}

class PhoneApp {
    void onPublish(String file) {
        String video = new Converter().toMp4(file);
        String picture = new Thumbnails().from(file);         // oh! from the wrong file
        new Storage().save(video, picture);                   // and no subtitles
    }
}

new WebPage().onPublish("trip.mov");
new PhoneApp().onPublish("trip.mov");
```
```python
class Converter:
    def to_mp4(self, file: str) -> str:
        return file.replace(".mov", ".mp4")

class Thumbnails:
    def make(self, video: str) -> str:
        return video + ".jpg"

class Subtitles:
    def listen(self, video: str) -> str:
        return video + ".srt"

class Storage:
    def save(self, *files: str) -> None:
        print("saved " + ", ".join(files))

class WebPage:
    def on_publish(self, file: str) -> None:
        video = Converter().to_mp4(file)
        picture = Thumbnails().make(video)
        text = Subtitles().listen(video)
        Storage().save(video, picture, text)

class PhoneApp:
    def on_publish(self, file: str) -> None:
        video = Converter().to_mp4(file)
        picture = Thumbnails().make(file)  # oh! from the wrong file
        Storage().save(video, picture)  # and no subtitles

WebPage().on_publish("trip.mov")
PhoneApp().on_publish("trip.mov")
```
```text
saved trip.mp4, trip.mp4.jpg, trip.mp4.srt
saved trip.mp4, trip.mov.jpg
```

The same recipe was written twice, and the second copy has two mistakes.

## The facade
::uml One class in front, everything else behind it
PhoneApp@0,0.5 | WebPage@0,1.5
VideoPublisher:hl@1.2,1 | + publish(file): String
zone behind the facade@2.4,0,2.4,3
Converter@2.4,0 | Thumbnails@2.4,1 | Subtitles@2.4,2 | Storage@2.4,3
PhoneApp --> VideoPublisher
WebPage --> VideoPublisher
VideoPublisher --> Converter
VideoPublisher --> Thumbnails
VideoPublisher --> Subtitles
VideoPublisher --> Storage
::

```java
import java.util.*;

class Converter { String toMp4(String file) { return file.replace(".mov", ".mp4"); } }
class Thumbnails { String from(String video) { return video + ".jpg"; } }
class Subtitles { String listen(String video) { return video + ".srt"; } }
class Storage {
    private final List<String> files = new ArrayList<>();
    void save(String file) { files.add(file); }
    int count() { return files.size(); }
}

class VideoPublisher {                                    // the facade
    private final Converter converter = new Converter();
    private final Thumbnails thumbnails = new Thumbnails();
    private final Subtitles subtitles = new Subtitles();
    private final Storage storage;

    VideoPublisher(Storage storage) { this.storage = storage; }

    String publish(String file) {                         // one simple method
        String video = converter.toMp4(file);
        storage.save(video);
        storage.save(thumbnails.from(video));
        storage.save(subtitles.listen(video));
        return "online: " + video;
    }
}

Storage storage = new Storage();
VideoPublisher publisher = new VideoPublisher(storage);
System.out.println(publisher.publish("trip.mov"));        // web page
System.out.println(publisher.publish("cat.mov"));         // phone app
System.out.println(storage.count() + " files");
```
```python
class Converter:
    def to_mp4(self, file: str) -> str:
        return file.replace(".mov", ".mp4")

class Thumbnails:
    def make(self, video: str) -> str:
        return video + ".jpg"

class Subtitles:
    def listen(self, video: str) -> str:
        return video + ".srt"

class Storage:
    def __init__(self) -> None:
        self.files: list[str] = []

    def save(self, file: str) -> None:
        self.files.append(file)

class VideoPublisher:  # the facade
    def __init__(self, storage: Storage) -> None:
        self._converter = Converter()
        self._thumbnails = Thumbnails()
        self._subtitles = Subtitles()
        self._storage = storage

    def publish(self, file: str) -> str:
        video = self._converter.to_mp4(file)
        self._storage.save(video)
        self._storage.save(self._thumbnails.make(video))
        self._storage.save(self._subtitles.listen(video))
        return f"online: {video}"

storage = Storage()
publisher = VideoPublisher(storage)
print(publisher.publish("trip.mov"))  # web page
print(publisher.publish("cat.mov"))  # phone app
print(f"{len(storage.files)} files")
```
```text
online: trip.mp4
online: cat.mp4
6 files
```

::useq One call in front, the work behind (subtitles go the same way)
App:actor | p: VideoPublisher | c: Converter | t: Thumbnails | s: Storage
0>1: publish("trip.mov")
1>2: toMp4(...)
2-->1: trip.mp4
1>3: from(...)
3-->1: a picture
1>4: save(...)
4-->1: done
1-->0: "online"
::

## Easy, not closed
A facade does **not** lock the door. Most callers use the simple button. An expert who only wants a new small picture may still talk to `Thumbnails` directly.

::flow Most take the front door, a few use the side door
App:c@0,0 | Design tool:c@0,1
VideoPublisher:hl@1.3,0
Thumbnails:s@2.8,0.5
App > VideoPublisher: publish()
VideoPublisher > Thumbnails
Design tool ~> Thumbnails: directly, allowed
::

## The danger: the facade grows fat
Because the facade is so practical, everybody wants to add "just one thing". After a year it calculates prices, checks passwords and knows everybody. Then it is a **god class** (see [Coupling and cohesion](coupling-cohesion.html)).

::stack Still a facade?
cols: Sign | Good | Too much
{good} What it contains | The **order** of the steps | The rules of the steps
{eth} Its size | Short methods, mostly calls | Hundreds of lines with if and else
{warm} How many topics | One: publishing | Publishing, payment and login
::

A simple test: if you delete the facade, no **knowledge** may get lost, only comfort.

## Facade in design questions
In nearly every design question there is one class that the demo talks to: `ParkingLot`, `VendingMachine`, `ElevatorSystem`. It offers three or four simple methods, and behind them work the small classes. This is a facade. You use it without thinking about it.

::uml The class that your demo calls is often a facade
Demo@0,0.75
ParkingLot:hl@1.1,0.75 | + enter(plate): Ticket | + leave(ticket): int
SpotFinder@2.4,0 | PriceRule@2.4,0.75 | TicketBook@2.4,1.5
Demo --> ParkingLot
ParkingLot --> SpotFinder
ParkingLot --> PriceRule
ParkingLot --> TicketBook
::

In Java libraries, `HttpClient` hides connections, headers and threads behind one `send`. In Python, `shutil.copytree` copies a whole folder with one call.

## Facade, adapter, mediator
::stack Three classes "in the middle"
cols: Pattern | Reason | Do the helpers know it?
{good} Facade | Make many things simple | No. They do not know that it exists
{eth} [Adapter](adapter.html) | Make one thing fit | No
{warm} [Mediator](mediator.html) | Let many things talk through one | Yes, they call it back
::

> tip: In the interview|"The demo only talks to `ParkingLot`. It is a thin facade: it knows the order of the steps, the rules are in `PriceRule` and `SpotFinder`." With this sentence you answer the question "is this not a god class?" before it is asked.

## The official words
| They say | It means |
| **Subsystem** | The helpers behind the facade, such as converter and storage |
| **Entry point** | The one class where callers start |
| **Orchestration** | Calling the helpers in the right order |
| **Loose coupling** | The app knows one class instead of four |
| **Service layer** | The same idea in big programs: one simple class for each task |

!! A facade is one simple method in front of many helpers.
!! It knows the order of the steps, but not the rules inside of them.
!! It makes the normal case easy and does not forbid the direct way.

?? What does a facade do?
It offers one simple method and calls several helpers in the right order behind it.
?? Why were the two copies of the recipe dangerous?
The second copy had mistakes: a picture from the wrong file and no subtitles.
?? May a caller still use a helper directly?
Yes. The facade is a simple front door, not a wall.
?? How do you see that a facade has become a god class?
It contains rules, many if and else, and more than one topic.
?? What is the difference to an adapter?
An adapter makes one thing fit another interface. A facade makes several things simple.
